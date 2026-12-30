# Invoice & Receipt Extraction Recipe

Read an invoice image with OCR, have FOTOhub AI return the fields as JSON, then check the arithmetic in your own code. Everything here works with an API key.

## What's actually possible today

| Step | How |
|---|---|
| Read the text | `POST /v1/ai/analyze/image` (`ocr`), or `POST /v1/cpu/ocr` for PDFs ([OCR](/api/ocr-documents)) |
| Extract fields | chat completion with FOTOhub AI |
| Check totals | your code |
| Store or send to an accounting system | your code; there is no ERP connector |

## Extract one invoice

```python
import json
import os
from fotohub import FotoHub

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])

PROMPT = (
    "Extract data from the invoice text. Answer with JSON only: "
    '{"vendor": str, "date": "YYYY-MM-DD", "currency": str, "total": number, '
    '"line_items": [{"description": str, "quantity": number, "unit_price": number}]}. '
    "Use null for anything missing."
)

def extract_invoice(image_url: str) -> dict:
    text = client.analyze_image(image_url, features=["ocr"])["ocr"]["text"]
    reply = client.chat(
        [{"role": "system", "content": PROMPT}, {"role": "user", "content": text}],
        model="gpt-5.6-terra",
        temperature=0,
    )
    answer = reply["choices"][0]["message"]["content"]
    return json.loads(answer[answer.index("{"):answer.rindex("}") + 1])
```

## Reconcile line items yourself

```python
def reconcile(invoice: dict, tolerance: float = 0.01) -> bool:
    """True when the line items add up to the stated total (taxes may make them differ)."""
    total = invoice.get("total")
    if total is None:
        return False
    line_sum = sum((i.get("quantity") or 0) * (i.get("unit_price") or 0) for i in invoice.get("line_items") or [])
    return abs(total - line_sum) <= tolerance
```

Send anything that does not reconcile to a person.

## Processing multiple documents

There is no batch endpoint, so loop over your files and keep concurrency low:

```python
from concurrent.futures import ThreadPoolExecutor

urls = ["https://example.com/invoice-1.jpg", "https://example.com/invoice-2.jpg"]

with ThreadPoolExecutor(max_workers=4) as pool:
    results = list(pool.map(extract_invoice, urls))

for url, invoice in zip(urls, results):
    print(url, invoice.get("total"), reconcile(invoice))
```

## Errors

| HTTP Status | Meaning |
|:---|:---|
| `400` | Missing or invalid input |
| `401` | Missing or invalid key |
| `402` | Not enough balance |
| `429` | Rate limit: retry after a pause |
