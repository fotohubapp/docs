# Video to Viral Shorts Pipeline

Two ways to turn a long video into Shorts, Reels or TikToks: one managed job, or your own chain of steps.

---

## One job

```python
import os, time, requests

API = "https://apis.fotohub.app"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}


def clip_job(source_url, **options):
    r = requests.post(f"{API}/v1/shorts/clips", headers=H, timeout=180,
                      json={"source_url": source_url, **options})
    r.raise_for_status()
    job_id = r.json()["job_id"]
    while True:
        state = requests.get(f"{API}/v1/shorts/clips/{job_id}", headers=H, timeout=60).json()
        if state["status"] in ("completed", "failed", "cancelled"):
            return state
        time.sleep(15)


state = clip_job("https://example.com/webinar.mp4", max_clips=5, aspect_ratio="9:16", caption_style="karaoke")
print(state["status"], len(state.get("clips", [])))
```

## Modular Step-by-Step Pipeline REST API (`/v1/shorts/*`)

`ingest` takes a `video_url` and returns a `job_id`; the later steps name that job. Each step is billed on its own. Bodies: [Pipeline REST API](/api/shorts-clips#pipeline-rest-api).

| Step | Endpoint | USD |
|------|----------|----:|
| Ingest | `POST /v1/shorts/ingest` | $0.107181 |
| Transcribe | `POST /v1/shorts/transcribe` | $0.107181 |
| Detect scenes | `POST /v1/shorts/detect-scenes` | $0.160772 |
| Pick clips | `POST /v1/shorts/generate-clips` | $0.267953 |
| Captions | `POST /v1/shorts/captions` | $0.107181 |
| Reframe | `POST /v1/shorts/reframe` | $0.160772 |
| Render | `POST /v1/shorts/render` | $0.267953 |

```bash
curl -X POST https://apis.fotohub.app/v1/shorts/reframe \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"job_id": "JOB_ID", "clip_ids": ["CLIP_ID"], "target_ratio": "9:16"}'
```

---

## Webhooks instead of polling

Pass `webhook_url` and `webhook_secret` to be called on `shorts.job.started`, `shorts.clip.rendered`, `shorts.job.completed` and `shorts.job.failed`. Test your receiver with `POST /v1/shorts/clips/webhook-test`; the payload shapes and signature are described by `GET /v1/shorts/clips/events`.

There is no streaming progress endpoint and no export or publishing endpoint: download the files from each clip's `outputs`.

## Cost and tips

- One job costs $0.803859, however many clips it yields. A failed job is refunded; a cancelled one only if it had delivered no clip.
- YouTube links are refused without a charge. Download the video yourself and send a direct https link to the file.
- Prices: [`GET /v1/pricing`](/api/billing). Full parameter table: [Shorts & Clips API](/api/shorts-clips).
