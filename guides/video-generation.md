# Guide: Video Generation with the SDK

Generate videos from text or images. Video generation is asynchronous: you submit a job and poll for the result.

::: info Async by Design
A render takes from about 30 seconds to several minutes. The API answers `202` with a `job_id`. `generate_seedance` / `generateSeedance` submit and poll for you, for Seedance and for [producer models](/api/video-generation#producer-models) alike.
:::

## Prerequisites

- API key from [fotohub.app/settings/api](https://fotohub.app/settings/api) and a funded wallet
- Python: `pip install fotohub` — or TypeScript: `npm install fotohub`

---

## Basic Text-to-Video

::: code-group
```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

video = client.generate_seedance(
    prompt="A golden retriever running through a field of sunflowers, slow motion, cinematic",
    model="seedance-2-0-mini",
    duration=5,
    resolution="720p",
)
print(video["video_url"])
```
```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const video = await client.generateSeedance({
  prompt: "A golden retriever running through a field of sunflowers, slow motion, cinematic",
  model: "seedance-2-0-mini",
  duration: 5,
  resolution: "720p",
});
console.log(video.video_url);
```
```bash [cURL]
JOB_ID=$(curl -s -X POST https://apis.fotohub.app/v1/ai/generate/video \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "seedance-2-0-mini", "prompt": "A golden retriever running through a field", "duration": 5}' \
  | jq -r '.job_id')

while true; do
  RESULT=$(curl -s "https://apis.fotohub.app/v1/ai/generate/video/$JOB_ID" \
    -H "Authorization: Bearer $FOTOHUB_API_KEY")
  STATUS=$(echo "$RESULT" | jq -r '.status')
  echo "Status: $STATUS"
  [ "$STATUS" = "completed" ] && echo "$RESULT" | jq -r '.video_url' && break
  [ "$STATUS" = "failed" ] && echo "$RESULT" | jq -r '.error' && break
  sleep 10
done
```
:::

`generate_video` / `generateVideo` returns as soon as a queued job is accepted, without a `video_url`, so do not use it for these models.

---

## How Async Jobs Work

1. **Submit**: the wallet is charged and you get a `job_id`
2. **Queue / process**: status `queued`, then `processing`
3. **Complete**: status `completed` with `video_url`
4. **Failure**: status `failed`; the charge is refunded (`refunded` says so)

```
Submit (charged) → queued → processing → completed
                                       └→ failed (refunded)
```

---

## Image-to-Video (I2V)

The model uses your image as the first frame. `image_url` must be a public HTTPS URL.

::: code-group
```python [Python]
video = client.generate_seedance(
    prompt="Camera slowly zooming in, gentle wind moving the leaves",
    image_url="https://example.com/landscape.jpg",
    model="seedance-2-0-mini",
)
print(video["video_url"])
```
```typescript [TypeScript]
const clip = await client.generateSeedance({
  prompt: "Camera slowly zooming in, gentle wind moving the leaves",
  image_url: "https://example.com/landscape.jpg",
  model: "seedance-2-0-mini",
});
console.log(clip.video_url);
```
:::

### I2V Best Practices

| Tip | Details |
|-----|---------|
| Use clear subjects | A single focal point animates better |
| Describe the motion | "camera panning left" beats "nice video" |
| Match aspect ratio | Set `aspect_ratio` to match your source image |
| Avoid text in images | Text tends to distort |

---

## Video Models Comparison

| Model | Duration | Max resolution | USD per second |
|-------|----------|----------------|---------------:|
| `seedance-2-0-mini` | 4-15 s | 720p | ~$0.076 (720p) |
| `hailuo-h3-lite` | 4-15 s | 1080p | from $0.031133 |
| `pixverse-v7` | 3-30 s | 1080p | from $0.044475 |
| `veo-3.1-fast` | 4, 6, 8 s | 1080p | from $0.096363 |
| `kling-3.0` | 3-15 s | 1080p | from $0.102293 |
| `kling-4.0` | 3-30 s | 1080p | from $0.18976 |
| `veo-3.1` | 4, 6, 8 s | 1080p | $0.240165 |
| `seedance-2-5` | 4-30 s | 720p | ~$0.233 (720p) |
| `seedance-2-0-pro` | 4-15 s | 4K | ~$0.15 (720p) |

The full list with prices is in the [reference](/api/video-generation#model-pricing).

### Model Selection Decision Tree

```
Cheap preview?                      → seedance-2-0-mini at 480p, or hailuo-h3-lite
Longer than 15 seconds?             → seedance-2-5, kling-4.0, pixverse-v7
Edit or extend an existing video?   → seedance-2-5
4K?                                 → seedance-2-0-pro or seedance-2-6
Talking portrait with your audio?   → kling-avatar
```

---

## Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `prompt` | string | required | Video description |
| `model` | string | send it | Model ID |
| `image_url` | string | — | Source image for image-to-video |
| `resolution` | string | `720p` | What the model supports |
| `duration` | int | `5` | Seconds, model-dependent |
| `aspect_ratio` | string | `16:9` | Output aspect ratio |
| `generate_audio` | bool | model-dependent | Native soundtrack |
| `callback_url` | string | — | Seedance only, see below |

---

## Async Workflow Patterns

### Pattern 1: Callback (Seedance only)

```bash
curl -s -X POST https://apis.fotohub.app/v1/ai/generate/video \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Product showcase, 360 rotation",
    "model": "seedance-2-0-mini",
    "callback_url": "https://your-app.com/webhooks/video-done"
  }'
```

The callback is not signed: confirm the job with `GET /v1/ai/generate/video/{job_id}` when it arrives. See [Webhook Notifications](/api/video-generation#webhook-notifications).

### Pattern 2: SDK Auto-Polling

`generate_seedance(..., poll_interval=10, timeout=1800)` / `generateSeedance({ ..., pollInterval: 10000, maxWait: 1800000 })`.

### Pattern 3: Manual Polling with Progress

```typescript
const headers = {
  Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
  "Content-Type": "application/json",
};
const job = await (await fetch("https://apis.fotohub.app/v1/ai/generate/video", {
  method: "POST",
  headers,
  body: JSON.stringify({ model: "veo-3.1-fast", prompt: "Waves at dusk", duration: 6 }),
})).json();

let status;
do {
  await new Promise((r) => setTimeout(r, 10_000));
  status = await (await fetch(job.poll_url, { headers })).json();
  console.log(status.status, status.progress);
} while (status.status !== "completed" && status.status !== "failed");
console.log(status.video_url ?? status.error);
```

---

## Batch Video Processing

Submit all jobs first, then poll. Submitting video is limited to 5 requests per minute.

```python
import os
import time
import requests

headers = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}
url = "https://apis.fotohub.app/v1/ai/generate/video"

jobs = []
for prompt in ["a red kite over hills", "rain on a window", "a paper boat on a stream"]:
    r = requests.post(url, headers=headers, json={"model": "seedance-2-0-mini", "prompt": prompt, "duration": 5})
    r.raise_for_status()
    jobs.append(r.json()["job_id"])
    time.sleep(12)

pending = set(jobs)
while pending:
    for job_id in list(pending):
        status = requests.get(f"{url}/{job_id}", headers=headers).json()
        if status.get("status") in ("completed", "failed"):
            print(job_id, status.get("video_url") or status.get("error"))
            pending.discard(job_id)
    time.sleep(15)
```

See also the [Batch Processing Guide](/guides/batch-processing).

---

## Video Prompt Engineering

### Effective Motion Descriptions

| Good prompt | Why it works |
|------------|-------------|
| "Camera slowly pans left revealing a cityscape" | Specific camera motion |
| "Woman turns head to the right, hair flowing" | Clear subject action |
| "Rain drops falling in slow motion, macro lens" | Speed and camera |

| Weak prompt | Why it fails |
|-------------|-------------|
| "Nice city video" | No motion |
| "A beautiful scene" | No subject, no action |

### Duration Guidelines

| Duration | Best for |
|----------|----------|
| 3-5 s | Product shots, loops |
| 5-10 s | Short scenes, social clips |
| 15-30 s | Long takes (`seedance-2-5`, `kling-4.0`) |
| Longer | Stitch several clips |

---

## Handling Long Jobs

```python
video = client.generate_seedance("...", model="seedance-2-0-mini", timeout=600, poll_interval=5)
```

A timeout does not cancel the job; poll `GET /v1/ai/generate/video/{job_id}` later.

---

## Error Handling

```python
from fotohub import FotoHub, FotoHubError, InsufficientFundsError, TimeoutError

client = FotoHub(api_key="YOUR_API_KEY")

try:
    video = client.generate_seedance("a lighthouse at dusk", model="seedance-2-0-mini")
    print(video["video_url"])
except InsufficientFundsError:
    print("Top up the wallet")
except TimeoutError:
    print("Still rendering; poll the job later")
except FotoHubError as e:
    print(e.status_code, e.message)
```

---

## Performance Tips

1. Draft short and at 480p, then re-render only what you keep
2. Start from an image for more predictable results
3. Poll every 10 seconds or so, not every second
4. Download finished videos; the URLs expire

---

## Related

- [Video Generation API Reference](/api/video-generation)
- [Image Generation Guide](/guides/image-generation) — source images for image-to-video
- [Batch Processing](/guides/batch-processing)
- [Webhooks Guide](/guides/webhooks)
- [SDK Setup](/guides/sdk-setup)
- [Models Catalog](/api/models)
