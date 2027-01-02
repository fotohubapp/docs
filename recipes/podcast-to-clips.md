# Long-Form Podcast to Viral Shorts Studio

Turn a long podcast or interview into vertical clips with captions and scores using one asynchronous job.

---

## Submit and collect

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


state = clip_job("https://example.com/episode-42.mp4",
                 max_clips=8, min_duration=30, max_duration=90,
                 caption_style="hormozi", reference="ep-42")

for clip in state.get("clips", []):
    for out in clip.get("outputs", []):
        print(clip.get("title"), out["url"])
```

For podcasts, keep `remove_filler` and `enhance_audio` on (the default) and raise `min_duration` so answers are not cut off.

## Transcript only

```python
r = requests.post(f"{API}/v1/ai/transcribe", headers=H, timeout=600,
                  json={"audio_url": "https://example.com/episode-42.mp3"})
print(r.json()["text"])
```

Transcription costs $0.006 per minute (files up to 200 MB / 240 minutes).

---

## Webhooks instead of polling

Pass `webhook_url` and `webhook_secret` to be called on `shorts.job.started`, `shorts.clip.rendered`, `shorts.job.completed` and `shorts.job.failed`. Test your receiver with `POST /v1/shorts/clips/webhook-test`; the payload shapes and signature are described by `GET /v1/shorts/clips/events`.

There is no streaming progress endpoint and no export or publishing endpoint: download the files from each clip's `outputs`.

## Cost and tips

- One job costs $0.803859, however many clips it yields. A failed job is refunded; a cancelled one only if it had delivered no clip.
- YouTube links are refused without a charge. Download the video yourself and send a direct https link to the file.
- Prices: [`GET /v1/pricing`](/api/billing). Full parameter table: [Shorts & Clips API](/api/shorts-clips).
