# API Playground

Ready-to-run cURL requests for the main endpoints. Replace `YOUR_API_KEY` with a key from the [console](https://fotohub.app/console).

Calls debit your **prepaid USD wallet**. Prices shown are list prices at the time of writing; the live list is `GET https://apis.fotohub.app/v1/pricing`.

::: tip Interactive Console
The [console](https://fotohub.app/console) offers a graphical way to try requests.
:::

---

## Image Generation

### Text-to-Image (Seedream 5.0)

**$0.0315 per image.**

::: code-group

```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "seedream-5-0-260128",
    "prompt": "Professional product photography, white sneakers on marble surface, soft studio lighting",
    "aspect_ratio": "1:1",
    "num_images": 1
  }'
```

```python [Python]
import httpx

response = httpx.post(
    "https://apis.fotohub.app/v1/ai/generate/image",
    headers={"Authorization": "Bearer YOUR_API_KEY"},
    json={"model": "seedream-5-0-260128", "prompt": "White sneakers on marble, studio lighting"},
    timeout=180,
)
data = response.json()
print(data["images"][0]["url"], data["cost_usd"])
```

```typescript [TypeScript]
const response = await fetch('https://apis.fotohub.app/v1/ai/generate/image', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer YOUR_API_KEY',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ model: 'seedream-5-0-260128', prompt: 'White sneakers on marble' }),
});

const data = await response.json();
console.log(data.images[0].url, data.cost_usd);
```

:::

The image link is signed and expires: download the file, see [Image Generation](/api/image-generation#response-format).

### FLUX.2 Pro

**$0.255 per image.**

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "flux-2-pro", "prompt": "Cinematic portrait at dusk, golden hour", "aspect_ratio": "2:3"}'
```

### Batch Image Generation (4 Variants)

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "seedream-5-0-260128", "prompt": "Skincare serum bottle on black marble", "num_images": 4, "seed": 42}'
```

---

## Video Generation

### Text-to-Video (Seedance 2.0 Mini)

Video is asynchronous: submit, then poll.

```bash
JOB_ID=$(curl -s -X POST https://apis.fotohub.app/v1/ai/generate/video \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "seedance-2-0-mini", "prompt": "Drone over a misty pine forest at sunrise", "duration": 5, "aspect_ratio": "16:9"}' \
  | jq -r '.job_id')

while true; do
  RESULT=$(curl -s "https://apis.fotohub.app/v1/ai/generate/video/$JOB_ID" \
    -H "Authorization: Bearer YOUR_API_KEY")
  STATUS=$(echo "$RESULT" | jq -r '.status')
  echo "Status: $STATUS"
  case "$STATUS" in
    completed) echo "$RESULT" | jq -r '.video_url'; break ;;
    failed)    echo "$RESULT" | jq -r '.error'; break ;;
  esac
  sleep 10
done
```

### Image-to-Video

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/video \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "seedance-2-0-mini", "prompt": "She turns her head slowly and smiles", "image_url": "https://example.com/portrait.jpg", "duration": 5, "aspect_ratio": "9:16"}'
```

See [Video Generation](/api/video-generation) for models and parameters.

---

## Chat Completion

### GPT-5.6 Terra (streaming)

**$2 per 1M input tokens, $12 per 1M output tokens.**

```bash
curl -N -X POST https://apis.fotohub.app/v1/ai/chat/completions \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.6-terra",
    "messages": [
      {"role": "system", "content": "You are a senior Python engineer."},
      {"role": "user", "content": "Write a FastAPI endpoint that validates HMAC-SHA256 webhook signatures"}
    ],
    "stream": true,
    "max_tokens": 2000
  }'
```

### GPT-5.6 Luna

**$0.20 per 1M input tokens, $1.20 per 1M output tokens.**

```bash
curl -X POST https://apis.fotohub.app/v1/ai/chat/completions \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.6-luna", "messages": [{"role": "user", "content": "Summarize the benefits of prepaid API billing"}], "max_tokens": 500}'
```

---

## Music & Audio Generation

### AI Music

**$0.107181 per track** (`fotohub-music`).

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/music \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "fotohub-music", "prompt": "Upbeat electronic track, 128 BPM", "duration": 30, "instrumental": true}'
```

### Sound Effect Generation

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/sfx \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Heavy metal door slamming in a concrete corridor", "duration": 3}'
```

### Text-to-Speech

**$0.016 per 1K characters**, at least 1,000 characters per request. Voices are listed at `GET /v1/ai/tts/polly/voices`.

```bash
curl -X POST https://apis.fotohub.app/v1/ai/tts/polly/synthesize \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text": "Welcome to FOTOhub.", "voice_id": "Joanna", "engine": "neural", "output_format": "mp3"}'
```

---

## Background Removal

### Standard Background Removal

**$0.107181 per image.** The body is JSON with a public image URL, not a file upload.

```bash
curl -X POST https://apis.fotohub.app/v1/images/remove-background \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/product.jpg", "output_format": "png"}'
```

The result is in `output_url`.

### Advanced (edge controls)

```bash
curl -X POST https://apis.fotohub.app/v1/images/remove-background/advanced \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/model.jpg", "feather": 3, "output_format": "png"}'
```

---

## Document OCR & Intelligence

### Extract Text from PDF

**$0.0015 per page.** The document goes in the JSON body as base64.

```bash
curl -X POST https://apis.fotohub.app/v1/ai/document/detect-text \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"document\": \"$(base64 -w0 invoice.pdf)\"}"
```

### Table Extraction

**$0.015 per page.** `features` accepts `TABLES`, `FORMS`, `SIGNATURES`, `LAYOUT`.

```bash
curl -X POST https://apis.fotohub.app/v1/ai/document/analyze \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"document\": \"$(base64 -w0 statement.pdf)\", \"features\": [\"TABLES\", \"FORMS\"]}"
```

---

## 3D Model Generation

Models and prices: `GET /v1/ai/generate/3d/models`. `mode` is `image-to-3d` or `text-to-3d`; an image is sent as base64 (`image_base64`).

```bash
curl -s -X POST https://apis.fotohub.app/v1/ai/generate/3d \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"mode": "text-to-3d", "model": "fh-text-3d", "prompt": "a ceramic teapot", "format": "glb"}'
```

See [3D Generation](/api/3d-generation) for the response and how to fetch the model.

---

## Virtual Try-On

**$0.064309 per image.** Asynchronous: submit, then poll.

```bash
JOB_ID=$(curl -s -X POST https://apis.fotohub.app/v1/ai/tryon \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "person_image_url": "https://example.com/person.jpg",
    "garment_image_url": "https://example.com/tshirt.jpg",
    "category": "tops",
    "garment_photo_type": "flat-lay"
  }' | jq -r '.job_id')

curl "https://apis.fotohub.app/v1/ai/tryon/$JOB_ID" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

---

## Shorts / Podcast Clipping

```bash
curl -X POST https://apis.fotohub.app/v1/shorts/clips \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "source_url": "https://example.com/podcast_ep104.mp4",
    "max_clips": 5,
    "min_duration": 20,
    "max_duration": 60,
    "aspect_ratio": "9:16",
    "captions": true,
    "webhook_url": "https://api.yourapp.com/webhooks/fotohub"
  }'
```

---

## Lip-Sync

**$0.003 per second** with `musetalk`. Model availability: `GET /v1/video/lip-sync/models`.

```bash
curl -X POST https://apis.fotohub.app/v1/video/lip-sync \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"video_url": "https://example.com/speaker.mp4", "audio_url": "https://example.com/speech.mp3", "model": "musetalk"}'
```

---

## Gabriel AI (Intelligent Prompt Router)

### Route to the Right Feature

```bash
curl -X POST https://apis.fotohub.app/v1/ai/gabriel \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Make a video of ocean waves at sunset", "language": "en"}'
```

The answer has `action` (`route`, `answer`, `workflow` or `error`), `target`, `params` and `confidence`. See [Gabriel AI](/api/gabriel-ai) for autocomplete and recommendations.

---

## Translation

```bash
curl -X POST https://apis.fotohub.app/v1/ai/translate \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text": "The quick brown fox jumps over the lazy dog", "target_language": "ja"}'
```

---

## Billing & Wallet

### Check Your Balance

```bash
curl https://apis.fotohub.app/v1/billing/balance \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### Usage Analytics

The last 30 days:

```bash
curl https://apis.fotohub.app/v1/usage \
  -H "Authorization: Bearer YOUR_API_KEY" | jq '.totals | {requests: .totalRequests, costUsd}'
```

### Transaction History

```bash
curl "https://apis.fotohub.app/v1/billing/transactions?page=1&pageSize=10" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

---

## Models Catalog

```bash
# All image models
curl "https://apis.fotohub.app/v1/models?category=image"

# One model: filter the list
curl "https://apis.fotohub.app/v1/models?category=video" | jq '.models[] | select(.id == "seedance-2-0-mini")'
```

---

## Error Handling

FOTOhub uses standard HTTP status codes: `400` invalid request or switched-off model, `401` bad key, `402` wallet too low, `429` rate limited, `503` temporarily unavailable. Error bodies and retry advice are in the [Error Reference](/api/errors).
