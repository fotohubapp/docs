# Document Intelligence API

Turn a document into structured data with an API key in two steps: read the text, then ask FOTOhub AI for the fields you need.

**Base URL:** `https://apis.fotohub.app` · **Auth:** `Authorization: Bearer YOUR_API_KEY`

## Detect Text (OCR)

Use `POST /v1/vision/ocr` or `POST /v1/ai/analyze/image` for images, and `POST /v1/cpu/ocr` for PDFs and multi-page scans. See [OCR](/api/ocr-documents).

## Extract fields with FOTOhub AI

```python
import json
import os
from fotohub import FotoHub

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])

analysis = client.analyze_image("https://example.com/invoice.jpg", features=["ocr"])
text = analysis["ocr"]["text"]

reply = client.chat(
    [
        {"role": "system", "content": "Extract data from the document. Answer with JSON only, "
                                      "keys: vendor, date, currency, total, line_items[{description, quantity, price}]. "
                                      "Use null for anything that is not in the text."},
        {"role": "user", "content": text},
    ],
    model="gpt-5.6-terra",
    temperature=0,
)
answer = reply["choices"][0]["message"]["content"]
data = json.loads(answer[answer.index("{"):answer.rindex("}") + 1])
print(data)
```

A language model can misread or invent values. Validate the result (dates, totals, sums of line items) before you use it, and keep a person in the loop for payments.

Both calls are billed separately: the OCR per image and the chat per token ([Billing](/api/billing)).

## Routes for signed-in web users

`POST /v1/ai/document/detect-text`, `/analyze` (tables and form fields) and `/analyze-expense` (invoices and receipts) exist, but they accept only the session token of a user signed in to fotohub.app. An API key gets `401`, so third-party integrations cannot use them.

There is no document classification or batch extraction endpoint. PDF redaction by rectangles or search terms is part of [`POST /v1/cpu/pdf/finish`](/api/cpu-tools#full-tool-family).

## Errors

| HTTP Status | Meaning |
|:---|:---|
| `400` | Missing or invalid input |
| `401` | Missing or invalid key |
| `402` | Not enough balance |
| `429` | Rate limit |
