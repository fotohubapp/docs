# Shorts & Clips API

Turn long videos into short vertical clips with your API key.

---

## Two ways to use Shorts

| | |
|---|---|
| [Asynchronous clipping jobs](#asynchronous-clipping-pipeline-v1-shorts-clips) | One call: submit a video, get finished clips. Recommended. |
| [Pipeline REST API](#pipeline-rest-api) | Stateless steps you chain yourself. |

Projects, series, templates, publishing and analytics are dashboard features; they are not part of the public API (see [Shorts Console](/api/shorts-console)). The SDKs have no shorts methods, so call these endpoints over HTTP.

**Base URL:** `https://apis.fotohub.app`  
**Auth:** `Authorization: Bearer $FOTOHUB_API_KEY`

---

## Asynchronous Clipping Pipeline (`/v1/shorts/clips/*`)

The job downloads the source, transcribes it, finds and scores the moments, reframes, captions, cuts filler words, makes covers and renders in the background. It is billed once per job ($0.803859), not per clip.

### Endpoints

| Method | Endpoint | Description | Cost |
|--------|----------|-------------|------|
| `POST` | `/v1/shorts/clips` | Submit a job (`202`) | $0.803859 |
| `GET` | `/v1/shorts/clips` | Your jobs, newest first (`limit`, `offset`, `status`) | Free |
| `GET` | `/v1/shorts/clips/{job_id}` | Status, progress and clips | Free |
| `POST` | `/v1/shorts/clips/{job_id}/cancel` | Stop a job; rendered clips stay | Free |
| `GET` | `/v1/shorts/clips/events` | Webhook event catalogue | Free |
| `POST` | `/v1/shorts/clips/webhook-test` | Send a test payload to your endpoint | Free |
| `GET` | `/v1/shorts/clips/webhook-deliveries` | Recent delivery attempts | Free |

### 1. Submit Clipping Job

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `source_url` | string | required | Public video URL, or a storage path with `source_type: "upload"`. |
| `source_type` | string | detected | `url`, `youtube`, `upload`, `fh_library`. |
| `title` | string | — | Up to 200 characters. |
| `language` | string | detected | ISO code. |
| `max_clips` | integer | `10` | 1-30. |
| `min_duration` / `max_duration` | integer | `15` / `60` | Seconds, 5-180 / 10-300; max must exceed min. |
| `aspect_ratio` | string | `9:16` | `9:16`, `1:1`, `4:5`, `16:9`. |
| `caption_style` | string | `hormozi` | `hormozi`, `beasty`, `clean`, `karaoke`, `minimal`, `neon`, `typewriter`, `bold`, `none`. |
| `captions`, `reframe`, `hooks`, `covers`, `enhance_audio`, `remove_filler`, `retention_model` | boolean | `true` | Pipeline switches. |
| `broll` | boolean | `false` | Insert B-roll. |
| `webhook_url`, `webhook_secret`, `webhook_events` | | — | Callback; the secret (8-256 characters) signs it. |
| `reference` | string | — | Your own id, echoed back. |

YouTube may refuse downloads from servers; if a YouTube link fails, upload the file and pass its URL.

::: code-group

```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/shorts/clips \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"source_url": "https://example.com/podcast.mp4", "max_clips": 5, "reference": "ep-42"}'
```

```python [Python]
import os, time, requests

API = "https://apis.fotohub.app"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

job = requests.post(f"{API}/v1/shorts/clips", headers=H, timeout=180,
                    json={"source_url": "https://example.com/podcast.mp4", "max_clips": 5}).json()
job_id = job["job_id"]

while True:
    state = requests.get(f"{API}/v1/shorts/clips/{job_id}", headers=H, timeout=60).json()
    if state["status"] in ("completed", "failed", "cancelled"):
        break
    time.sleep(15)

for clip in state.get("clips", []):
    for out in clip.get("outputs", []):
        print(clip.get("title"), out["url"])
```

```typescript [TypeScript]
const API = "https://apis.fotohub.app";
const H = { Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`, "Content-Type": "application/json" };

const job: any = await (await fetch(`${API}/v1/shorts/clips`, {
  method: "POST",
  headers: H,
  body: JSON.stringify({ source_url: "https://example.com/podcast.mp4", max_clips: 5 }),
})).json();
console.log(job.job_id, job.status);
```

:::

The answer has `operation`, `job_id`, `status`, `cost_usd`, `billing` and the job's own fields. Poll `GET /v1/shorts/clips/{job_id}` (the `poll_url` in the answer is internal; use the public path).

### 2. Poll Job Status & Clips

`GET /v1/shorts/clips/{job_id}?clips=true` returns the job with its `status` and `clips`; each clip carries its title, timing, scores and `outputs` with download URLs. A job that fails is refunded.

### 3. Webhook Delivery & Signature Verification

Events: `shorts.job.started`, `shorts.clip.rendered`, `shorts.job.completed`, `shorts.job.failed`. `GET /v1/shorts/clips/events` returns the payload shapes and retry rules. With a `webhook_secret`, the header `X-FotoHub-Signature` carries the HMAC-SHA256 of the raw body; check the exact format with `webhook-test`.

---

## Pipeline REST API

Stateless steps: each call takes a `video_url` and returns the result. Nothing is stored as a project. The calls are synchronous and can take minutes, so use a long client timeout. A step that fails is refunded.

The answer is `{"operation": "...", "cost_usd": ..., "currency": "USD", "billing": {...}}` plus the engine's result fields.

| Endpoint | USD per call | Body |
|----------|-------------:|------|
| `POST /v1/shorts/ingest` | $0.107181 | `video_url`, `title?` |
| `POST /v1/shorts/transcribe` | $0.107181 | `video_url`, `language` (`auto`), `model` (`whisperx`) |
| `POST /v1/shorts/detect-scenes` | $0.160772 | `video_url`, `sensitivity` 0.1-1.0 (0.5) |
| `POST /v1/shorts/generate-clips` | $0.267953 | `video_url`, `transcript?`, `num_clips` 1-20 (5), `min_duration` 5-60 (15), `max_duration` 15-180 (60), `style` (`viral`, `informative`, `storytelling`, `highlight`) |
| `POST /v1/shorts/captions` | $0.107181 | `video_url`, `style` (`karaoke`, `subtitle`, `bold`, `minimal`, `animated`), `language` (`auto`), `font?`, `position` (`top`, `center`, `bottom`) |
| `POST /v1/shorts/reframe` | $0.160772 | `video_url`, `target_ratio` (`9:16`, `1:1`, `4:5`, `16:9`), `focus` (`auto`, `center`, `rule-of-thirds`) |
| `POST /v1/shorts/render` | $0.267953 | `video_url`, `captions` (true), `caption_style` (`karaoke`), `aspect_ratio` (`9:16`), `quality` (`draft`, `medium`, `high`), `watermark` (false) |
| `POST /v1/shorts/agent` | $0.803859 | `video_url`, `num_shorts` 1-10 (3), `style`, `aspect_ratio` (`9:16`, `1:1`, `4:5`), `captions`, `caption_style`, `language` |

```bash
curl -X POST https://apis.fotohub.app/v1/shorts/reframe \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"video_url": "https://example.com/clip.mp4", "target_ratio": "9:16"}'
```

---

## Errors

`401` bad key, `402` the wallet cannot cover the call, `422` invalid field, `429` rate or concurrency limit, `424`/`503` the shorts engine is unavailable (charges are refunded). Prices: [`GET /v1/pricing`](/api/billing).
