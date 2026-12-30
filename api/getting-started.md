# Getting Started

## Platform Overview

FOTOhub is one HTTPS API for generating and processing images, video, audio, 3D models and text.
Every call is authenticated with one API key and paid from one prepaid USD wallet.

### Available Services

| Service | Start here |
|---------|------------|
| Images | [Image Generation](/api/image-generation) |
| Video | [Video Generation](/api/video-generation) |
| Music, speech, transcription | [Music and Audio](/api/music-audio) |
| Chat | [Chat and LLM](/api/chat-llm) |
| Model recommendation | [Gabriel AI](/api/gabriel-ai) |
| Wallet and prices | [Billing](/api/billing) |

## Base URL

```
https://apis.fotohub.app
```

## Prerequisites & Account Setup

### 1. Creating an Account

Sign up at [fotohub.app](https://fotohub.app) and top up your wallet at
[fotohub.app/console/wallet](https://fotohub.app/console/wallet).

### 2. Generating an API Key

Create a key in the console and store it in an environment variable. It is shown once.

```bash
export FOTOHUB_API_KEY="fh_live_your_api_key"
```

#### There is only one type of key

Every API key starts with `fh_live_`. There is no test or sandbox key: successful calls are
charged. Storage bucket keys (`fhub_bkt_live_`) are separate. See
[Authentication](/api/authentication).

## SDK Installation for All Languages

::: code-group

```bash [Python]
pip install fotohub
```

```bash [TypeScript]
npm install fotohub
```

:::

There are no FOTOhub packages for [PHP](/sdk/php) or [Go](/sdk/go); use plain HTTPS as shown there.

## Your First 10 API Calls

All of these except the last two spend from your wallet.

### 1. Image Generation

::: code-group

```bash [cURL]
curl -s -X POST https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "seedream-5-0-260128", "prompt": "A ceramic mug on a wooden table"}'
```

```python [Python]
from fotohub import FotoHub

client = FotoHub()  # reads FOTOHUB_API_KEY
result = client.generate_image("A ceramic mug on a wooden table", model="seedream-5-0-260128")
print(result["images"][0], result["cost_usd"])
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });
const result = await client.generateImage({
  model: "seedream-5-0-260128",
  prompt: "A ceramic mug on a wooden table",
});
console.log(result.images[0]);
```

:::

### 2. Video Generation

Video is asynchronous: submit, then poll the job.

```bash
curl -s -X POST https://apis.fotohub.app/v1/ai/generate/video \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "seedance-2-0-mini", "prompt": "A paper boat on a calm pond", "duration": 5}'

curl -s https://apis.fotohub.app/v1/ai/generate/video/JOB_ID \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

### 3. Chat Completion

```bash
curl -s -X POST https://apis.fotohub.app/v1/ai/chat/completions \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.6-terra", "messages": [{"role": "user", "content": "Say hello"}]}'
```

### 4. Text-to-Speech

```bash
curl -s -X POST https://apis.fotohub.app/v1/ai/generate/speech \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text": "Welcome to our shop.", "model": "grok", "language": "en"}'
```

### 5. Background Removal

```bash
curl -s -X POST https://apis.fotohub.app/v1/images/remove-background \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/product.jpg"}'
```

### 6. OCR

```bash
curl -s -X POST https://apis.fotohub.app/v1/vision/ocr \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/receipt.jpg", "mode": "document"}'
```

### 7. 3D Generation

```bash
curl -s -X POST https://apis.fotohub.app/v1/ai/generate/3d \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"mode": "text-to-3d", "model": "fh-text-3d", "prompt": "a low-poly wooden chair", "format": "glb"}'
```

### 8. Translation

```bash
curl -s -X POST https://apis.fotohub.app/v1/ai/translate \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text": "Good morning", "target_language": "pl"}'
```

### 9. Webhooks Registration

```bash
curl -s -X POST https://apis.fotohub.app/v1/console/webhooks \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "Production", "url": "https://api.yourapp.com/webhooks/fotohub", "events": ["generation.completed", "generation.failed"]}'
```

### 10. Balance Check

```bash
curl -s https://apis.fotohub.app/v1/billing/balance \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

## Understanding Async Jobs

Video, and some image, music and 3D models, answer `202` with `job_id` and `poll_url`. Poll that URL
until `status` is `completed` or `failed`.

```python
import os
import time

import requests

headers = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}


def wait(job_id: str, timeout: float = 1800) -> dict:
    deadline = time.time() + timeout
    while time.time() < deadline:
        job = requests.get(
            f"https://apis.fotohub.app/v1/ai/generate/video/{job_id}", headers=headers
        ).json()
        if job["status"] in ("completed", "failed"):
            return job
        time.sleep(10)
    raise TimeoutError(job_id)
```

## Webhook Quick Setup

### 1. Start ngrok

```bash
ngrok http 8000
```

### 2. Register webhook

Register the public HTTPS address as in [call 9](#_9-webhooks-registration). Keep the `secret` from
the response: deliveries are signed with it. Verification code is in [Webhooks](/guides/webhooks).

## Pricing

Every model has a price in USD. The live price list is public:

```bash
curl -s https://apis.fotohub.app/v1/pricing
```

To price a batch before running it, use `POST /v1/billing/estimate`; start only when the answer has
both `sufficient` and `priced` set to `true`. See [Billing](/api/billing#get-v1-billing-pricing).

## USD Wallet & Billing

The API is prepaid. A call the balance does not cover is refused with `402` and nothing is charged.
There is no overage, and web app credits or plans do not pay for API calls.

### Minimum Top-up

$10. Top up in the console; amounts from $500 earn a volume bonus
([packages](/api/billing#get-v1-billing-topup-packages)).

### Transaction History

```bash
curl -s "https://apis.fotohub.app/v1/billing/transactions?pageSize=10" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

## Rate Limits Overview

A key allows 60 requests per minute by default (up to 600), expensive endpoints have their own
limits, and each `429` carries `Retry-After`. See [Rate Limits](/api/rate-limits).

## Error Handling Fundamentals

| Status | Meaning |
|--------|---------|
| `400` / `422` | Invalid request |
| `401` | Missing or invalid key |
| `402` | Wallet balance too low |
| `403` | Key scope or account does not allow this |
| `429` | Rate limit; wait for `Retry-After` |
| `5xx` | Server or provider failure; retry with the same `X-Idempotency-Key` |

### DLQ & Retry Patterns

Webhook deliveries are attempted three times. Make your receiver idempotent, store events before
processing them, and reconcile missed ones by polling the job. See [Errors](/api/errors).

## Production Checklist

- Keys in a secret store, one per service, with only the scopes it needs
- `X-Idempotency-Key` on calls that cost money
- Handling for `402` and `429`
- Webhook signature verification
- A monthly spending limit (`PUT /v1/billing/overage-limit`)

## Next Steps

- [Quickstart](/guides/quickstart)
- [Python SDK](/sdk/python) and [TypeScript SDK](/sdk/typescript)
- [Errors](/api/errors)
