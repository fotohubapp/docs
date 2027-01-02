# Shorts & Clips API

Turn long videos into short vertical clips with your API key.

---

## Two ways to use Shorts

| | |
|---|---|
| [Asynchronous clipping jobs](#asynchronous-clipping-pipeline-v1-shorts-clips) | One call: submit a video, get finished clips. Recommended. |
| [Pipeline REST API](#pipeline-rest-api) | Steps on one job that you chain yourself, or one agent call. |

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
| `POST` | `/v1/shorts/clips/{job_id}/cancel` | Stop a running job. Rendered clips stay and the job is then paid for; with none rendered it is refunded within about 6 hours. `409` for a finished job | Free |
| `GET` | `/v1/shorts/clips/events` | Webhook event catalogue | Free |
| `POST` | `/v1/shorts/clips/webhook-test` | Send a test payload to your endpoint | Free |
| `GET` | `/v1/shorts/clips/webhook-deliveries` | Recent delivery attempts | Free |

### 1. Submit Clipping Job

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `source_url` | string | required | Public https link, or a path in your FOTOhub storage with `source_type: "upload"`. |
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

YouTube currently blocks downloads from our servers. A YouTube link is answered with `400` and nothing is charged: download the video yourself and send a direct https link to the file. The Shorts API has no upload call of its own: a file kept in an S3 bucket can be sent as a signed GET link that stays valid while the job downloads it.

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

`GET /v1/shorts/clips/{job_id}?clips=true` returns the job with its `status` and `clips`; each clip carries its title, timing, scores and `outputs` with download URLs. A failed job carries a short `error` that names the step.

### What was charged and what came back

A job that fails is refunded automatically, once, usually within about 10 minutes, to where the payment came from: the wallet, account credits, or both. A job that stops moving without an answer is refunded after 6 hours.

Cancelling: once a job has delivered at least one clip, or has finished, it stays paid for. A job cancelled before that is refunded within about 6 hours. Deleting clips afterwards does not change this.

`GET /v1/shorts/clips/{job_id}` and `GET /v1/shorts/jobs/{job_id}` show the state:

```json
"billing": {"charged_usd": 0.803859, "refunded_usd": 0.803859, "state": "refunded", "currency": "USD"}
```

| `state` | Meaning |
|---------|---------|
| `charged` | The charge stands: the job is running or finished. |
| `refund_pending` | The job failed, or was cancelled before any clip, and the refund is on its way. |
| `refunded` | Everything charged for this job came back. |
| `partly_refunded` | Several paid runs on one job, and some of them were given back. |

When account credits paid part or all of the job, `billing` also has `charged_credits` and `refunded_credits`.

`billing` is `null` when no charge is recorded for the job, or when it cannot be read just now.

### 3. Webhook Delivery & Signature Verification

Events: `shorts.job.started`, `shorts.clip.rendered`, `shorts.job.completed`, `shorts.job.failed`. `GET /v1/shorts/clips/events` returns the event list, the signature header and the retry rules. With a `webhook_secret`, the header `X-FotoHub-Signature` carries the HMAC-SHA256 of the raw body; check the exact format with `webhook-test`.

---

## Pipeline REST API

The steps work on a job. `ingest` fetches your video and returns a `job_id`; every later step names that job. A step answers when it is done and can take minutes, so use a long client timeout. `render` and `agent` answer at once and work in the background: poll the job.

Each answer is `{"operation": "...", "cost_usd": ..., "currency": "USD", "billing": {...}}` plus the step's result fields. A step that fails, or produces nothing, is refunded in the same request. A `render` or `agent` run that fails later is refunded as described [above](#what-was-charged-and-what-came-back).

| Endpoint | USD per call | Body |
|----------|-------------:|------|
| `POST /v1/shorts/ingest` | $0.107181 | `video_url`, `title?`, `language?` |
| `POST /v1/shorts/transcribe` | $0.107181 | `job_id`, `language` (`auto`), `diarize` (false) |
| `POST /v1/shorts/detect-scenes` | $0.160772 | `job_id` |
| `POST /v1/shorts/generate-clips` | $0.267953 | `job_id`, `num_clips` 1-20 (5), `min_duration` 5-180 (15), `max_duration` 10-300 (60), `query?` |
| `POST /v1/shorts/captions` | $0.107181 | `job_id`, `clip_ids`, `style` (`hormozi`), `language?` |
| `POST /v1/shorts/reframe` | $0.160772 | `job_id`, `clip_ids`, `target_ratio` (`9:16`, `1:1`, `4:5`, `16:9`), `focus` (`auto`, `center`, `speaker`, `subject`) |
| `POST /v1/shorts/render` | $0.267953 | `job_id`, `clip_ids`, `aspect_ratio` (`9:16`), `quality` (`draft` 720p, `medium` 1080p, `high`) |
| `POST /v1/shorts/agent` | $0.803859 | `video_url`, `num_shorts` 1-10 (3), `aspect_ratio` (`9:16`), `caption_style` (`hormozi`), `language` (`auto`) |
| `GET /v1/shorts/jobs/{job_id}` | Free | Status, transcript, scenes, `billing` |
| `GET /v1/shorts/jobs/{job_id}/clips` | Free | Clips with the URLs of rendered files (`video_9_16_url`, `video_1_1_url`, ...) |

`video_url` is a public https link to a video file, or a TikTok, Instagram, Vimeo, Twitch, Facebook or X link. The source may be up to 3 hours long.

While a render or agent run is working, further steps on that job answer `409` and are not charged.

```bash
H="Authorization: Bearer $FOTOHUB_API_KEY"
API=https://apis.fotohub.app/v1/shorts

JOB=$(curl -s -X POST $API/ingest -H "$H" -H "Content-Type: application/json" \
  -d '{"video_url": "https://example.com/talk.mp4"}' | jq -r .job_id)
curl -s -X POST $API/transcribe -H "$H" -H "Content-Type: application/json" -d "{\"job_id\": \"$JOB\"}"
curl -s -X POST $API/generate-clips -H "$H" -H "Content-Type: application/json" -d "{\"job_id\": \"$JOB\", \"num_clips\": 3}"
IDS=$(curl -s $API/jobs/$JOB/clips -H "$H" | jq -c '[.[].id]')
curl -s -X POST $API/render -H "$H" -H "Content-Type: application/json" -d "{\"job_id\": \"$JOB\", \"clip_ids\": $IDS}"
curl -s $API/jobs/$JOB -H "$H" | jq '{status, billing}'
```

---

## Errors

`400` a link we cannot use (not charged), `401` bad key, `402` the wallet cannot cover the call, `404` no such job on your account, `409` the job is still working (not charged), `422` invalid field, `429` rate or concurrency limit, `424`/`503` the shorts engine is unavailable (charges are refunded). Prices: [`GET /v1/pricing`](/api/billing).
