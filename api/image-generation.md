---
title: Image Generation API
description: Generate images with POST /v1/ai/generate/image - parameters, responses, asynchronous models, prices and errors.
---

# Image Generation

Generate images from a text prompt. One endpoint serves every image model. Prices are in USD from your
prepaid wallet; see [Models](/api/models#image-generation-models) and
[`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing).

## Endpoint

```
POST https://apis.fotohub.app/v1/ai/generate/image
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json
```

## Request Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `prompt` | string | required | What to draw |
| `model` | string | `gpt-image-2.5-flare` | A model ID. The examples use `seedream-5-0-260128` |
| `aspect_ratio` | string | `1:1` | `1:1`, `16:9`, `9:16`, `4:3`, `3:4` (producer models have their own lists) |
| `width`, `height` | integer | | Used to pick a size when `image_size` is absent; sent through as the size by GPT Image and MAI |
| `image_size` | string | | `1K`, `1.5K`, `2K`, `3K`, `4K`. Sets the price on size-priced models |
| `num_images` | integer | `1` | 1 to 8. Charged for what is delivered. The MAI models make one image per request |
| `quality` | string | `high` | GPT Image 2.5 and 2.6 only: `low`, `medium`, `high`. Sets the price |
| `negative_prompt` | string | | What to leave out, where the model supports it |
| `seed` | integer | | Reproducibility, where the model supports it |
| `image_urls` | array | | Reference images on `seedream-5-0-260128` (up to 2) and `dola-seedream-5-5-261028` (up to 10) |
| `background`, `output_format` | string | | Seedream 5.5 and GPT Image 2.5/2.6: `transparent` needs `png` |
| `output` | object | | [Deliver to your own bucket](/guides/bucket-delivery) |

Producer models take more fields, listed [below](#producer-image-models).

### Resolution changes the price

If you send no size, you are billed for the size the model renders: 1K on FLUX.2 and Grok, 2K on the
Seedream 4.0/4.5/5.0 Lite/5.5 models, 1K on Seedream 5.0 Pro, medium quality on `gpt-image-2`. GPT Image 2.5
and 2.6 default to `quality: "high"`. When only `width`/`height` are sent, a longest side of 1536 px or more
means 2K and 3072 px or more means 4K. The Python SDK always sends 1024x1024 unless you change it, which
means 1K.

## Examples

::: code-group

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/generate/image" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "seedream-5-0-260128",
    "prompt": "A green apple on a white studio backdrop, soft light",
    "aspect_ratio": "1:1"
  }'
```

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

result = client.generate_image(
    prompt="A green apple on a white studio backdrop, soft light",
    model="seedream-5-0-260128",
    image_size="2K",
)
print(result["images"][0]["url"], result["cost_usd"])
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });

const result = await client.generateImage({
  prompt: "A green apple on a white studio backdrop, soft light",
  model: "seedream-5-0-260128",
  image_size: "2K",
});
// The 1.10.0 types say string[]; the API returns objects with a `url`.
const image = result.images[0] as unknown as { url: string };
console.log(image.url);
```

:::

## Response Format

```json
{
  "model": "seedream-5-0-260128",
  "cost_usd": 0.0315,
  "currency": "USD",
  "billing": {
    "method": "wallet",
    "cost_usd": 0.0315,
    "balance_usd": 24.2485,
    "currency": "USD"
  },
  "usage": { "generated_images": 1, "resolution": "2048x2048", "generation_ms": 16998, "transfer_ms": 1800 },
  "images": [
    {
      "id": "38eacb12-2bd9-46ce-aab1-5fce671a003a",
      "url": "https://s1.fotohub.app/storage/v1/object/sign/api-generations/...",
      "file_size": 122541
    }
  ]
}
```

| Field | Description |
|-------|-------------|
| `images[].url` | A signed link that expires. Download the file, or send it to your own bucket with `output` |
| `cost_usd` | What the wallet paid, after any refund for images that were not delivered |
| `billing.cost_breakdown` | Price legs, on the Seedream models |
| `usage` | Timing and rendered size, on the Seedream models |
| `refunded_usd`, `refunded_credits` | Only when fewer images came back than you asked for: what went back to your wallet, and to your plan credits |
| `delivery` | Only when you sent `output` |

Image objects carry other internal fields; rely on `id` and `url`. Asynchronous models (below) return plain
URL strings.

A request can take from a few seconds to over two minutes. The gateway closes connections after about 100
seconds, so for slow models use [the asynchronous models](#producer-image-models) or retry with an
[idempotency key](/api/errors#idempotency-keys).

## Multiple images and what you pay for

`num_images` is charged up front and the difference is refunded when the model returns fewer. A model may cap
the number per request.

## Producer image models

`nano-banana-*`, `kling-image-*`, `midjourney-*`, `hunyuan-*` and `vega-image-*` take the same endpoint. A
picture can take minutes, so they answer `202` with a job that you poll until it is `completed` or `failed`.
The full ID list is in [Models](/api/models#producer-models).

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/image" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "nano-banana-3.1", "prompt": "A studio photo of a ceramic mug", "image_size": "2K", "aspect_ratio": "4:3"}'
# 202 {"model": "nano-banana-3.1", "job_id": "...", "status": "processing", "cost_usd": ...,
#      "poll_url": "https://apis.fotohub.app/v1/ai/generate/image/<job_id>"}
```

### Poll the job

```python
import os, time
import httpx

headers = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}
job = httpx.post("https://apis.fotohub.app/v1/ai/generate/image", headers=headers, timeout=60, json={
    "model": "nano-banana-3.1",
    "prompt": "A studio photo of a ceramic mug",
}).json()

while True:
    status = httpx.get(job["poll_url"], headers=headers, timeout=30).json()
    if status["status"] != "processing":
        break
    time.sleep(5)

print(status.get("images") or status.get("error"))
```

`status` is `processing`, `completed` or `failed`. A failed job carries `error` and `refunded`: a generation
that delivers nothing costs nothing. With `"wait": true` the first request waits up to 55 seconds and answers
`200` with the finished job if it is ready.

### Retrying safely

Send `X-Idempotency-Key` (a fresh UUID per picture you want). A repeat with the same key within 24 hours
returns the first answer and is charged once. See [Idempotency](/api/errors#idempotency-keys).

| Parameter | Notes |
|---|---|
| `image_size` | One of the model's sizes; it sets the price |
| `aspect_ratio` | Default `1:1` where the model supports it |
| `num_images` | 1 by default. Some models allow more; you pay per image |
| `image_urls` | Reference images (HTTPS), where the model accepts them |
| `transparent` | `nano-banana-4.0`, `vega-image-2.0-pro`, `hunyuan-image-3.5` |
| `mode`, `quality` | `vega-image-2.0-pro` only: `fast`/`precise`, `low` to `max` |
| `skill`, `length` | `kling-image-4.0-long`: `ecommerce`/`webpage`, `short`/`medium`/`long` |
| `image_set`, `local_edit` | Where the model offers them (not together). `local_edit` needs a reference image |
| `series`, `svg_layers` | Where the model offers them |
| `wait` | `true`: wait up to 55 s for the result |

`kling-image-4.0-long` and `hunyuan-world-panorama` choose their own shape and reject `aspect_ratio`, so call
them without the Python SDK's default `1:1`.

Prices: [producer image models](/guides/pricing#producer-image-models).

## IDA Q Image 2

`ida-q-image-2` is asynchronous and has its own parameters. See [IDA Q](/api/ida-q#ida-q-image-2).

## Editing an existing image

Use [`POST /v1/ai/edit/image`](/api/image-editing) or a
[Stability tool](/api/image-editing#image-studio-stability-ai-tools).

## Error Responses

| Status | When | Charged? |
|--------|------|----------|
| 400 | Missing `prompt`, bad `num_images` or `image_size`, too many reference images | No |
| 400 `model_not_available` | The model is switched off; the body lists alternatives | No |
| 401 | Missing or invalid key | No |
| 402 `insufficient_funds` | The wallet cannot cover the request | No |
| 429 | Rate limit | No |
| 500 / 502 / 504 | The generation failed after the charge | Refunded; the message ends with `Your wallet was not charged for this request.` |

See [Errors](/api/errors) for the body shapes.
