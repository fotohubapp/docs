# OCR & Document Intelligence

Read text from images and scans, and work with PDF and office files, with your API key. For turning the text into structured fields see [Document Intelligence](/api/document-intelligence).

**Base URL:** `https://apis.fotohub.app` · **Auth:** `Authorization: Bearer YOUR_API_KEY`

## OCR — Text Detection

| Route | Input | Result |
|-------|-------|--------|
| `POST /v1/vision/ocr` | one image URL | lines with boxes and confidence, plus the full text |
| `POST /v1/ai/analyze/image` with `features: ["ocr"]` | one image URL | text and blocks, together with other [image analysis](/api/image-analysis) if you ask for it |
| `POST /v1/cpu/ocr` | uploaded images or PDFs, up to 10 pages | job with `ocr.json` and `ocr.txt` |
| `POST /v1/cpu/pdf/ocr` | one uploaded PDF | a searchable PDF |

Prices are listed by [`GET /v1/pricing`](/api/billing).

### One image

```bash
curl -X POST https://apis.fotohub.app/v1/vision/ocr \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/receipt.jpg", "mode": "text"}'
```

`mode` is `text` (default: lines with boxes in image pixels) or `document` (reading-order text without boxes). The answer has `text`, `blocks`, `count`, `image_size` and `mode`.

```python
import os
import requests

res = requests.post(
    "https://apis.fotohub.app/v1/ai/analyze/image",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    json={"image_url": "https://example.com/receipt.jpg", "features": ["ocr"]},
)
res.raise_for_status()
print(res.json()["ocr"]["text"])
```

### Scanned PDFs and several pages

`/v1/cpu/*` tools take files from your FOTOhub storage, not URLs: upload, submit, then poll the job. How uploads, quotes and jobs work is described in [CPU tools](/api/cpu-tools#full-tool-family).

```python
import os
import time
import requests

API = "https://apis.fotohub.app/v1/cpu"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

data = open("scan.pdf", "rb").read()
up = requests.post(f"{API}/inputs/upload-url", headers=HEADERS,
                   json={"name": "scan.pdf", "size": len(data)}).json()
requests.put(up["upload_url"], data=data, headers={"Content-Type": "application/pdf"}).raise_for_status()

submit = requests.post(f"{API}/ocr", headers=HEADERS, json={
    "input_refs": [{"bucket": up["bucket"], "path": up["path"], "name": "scan.pdf",
                    "size": len(data), "content_type": "application/pdf"}],
})
submit.raise_for_status()
job_id = submit.json()["job_id"]  # absent when the answer is {"available": false}: nothing was charged

while True:
    job = requests.get(f"{API}/jobs/{job_id}", headers=HEADERS).json()
    if job["status"] in ("succeeded", "failed", "cancelled", "refunded"):
        break
    time.sleep(3)

for out in job.get("outputs") or []:
    if out["name"] == "ocr.txt":
        print(requests.get(out["url"]).text)
```

A tool that is not enabled for your account answers `403 feature_disabled` and nothing is charged.

## Working with PDF and office files

| Task | Route |
|------|-------|
| Merge, split, compress, convert (Office and PDF) | `POST /v1/documents/merge`, `/split`, `/compress`, `/convert`: see [simple file tools](/api/cpu-tools) |
| Rotate, protect, watermark, page numbers, redact, sign, compare, forms, repair | `/v1/cpu/pdf/*` |
| Markdown, text, CSV, EPUB conversions | `POST /v1/cpu/docs/convert` |

## Invoice & Receipt Extraction

With an API key, read the text with one of the routes above and let FOTOhub AI turn it into fields: see the [invoice recipe](/recipes/document-intelligence-pipeline).

## Analyze — Tables & Forms

Table and form analysis is available only to signed-in users of the web app, not to API keys ([details](/api/document-intelligence#routes-for-signed-in-web-users)).
