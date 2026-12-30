# Multilingual Lip-Sync & Video Dubbing

Transcribe the source speech, translate it, voice it, then lip-sync the video to the new audio. All steps take your API key.

---

## Pipeline

```mermaid
flowchart LR
    A[Original video + audio] --> B["POST /v1/ai/transcribe"]
    B --> C["POST /v1/ai/translate"]
    C --> D["POST /v1/ai/generate/speech"]
    D --> E["POST /v1/video/lip-sync"]
```

The new speech replaces the whole audio track. To keep music and effects, split the original with [`/v1/audio/stems`](/api/music-audio#stems-mastering-and-dubbing) and mix the non-vocal stem back under the new voice. To keep the speaker's own voice, [clone it](/api/voice-cloning) with their consent.

---

## Code

```python
import os, time, requests

API = "https://apis.fotohub.app"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}


def post(path, body, timeout=300):
    r = requests.post(f"{API}{path}", headers=H, json=body, timeout=timeout)
    r.raise_for_status()
    return r.json()


def transcribe(audio_url):
    return post("/v1/ai/transcribe", {"audio_url": audio_url})["text"]


def translate(text, language):
    return post("/v1/ai/translate", {"text": text, "target_language": language})["translated_text"]


def speak(text, language):
    return post("/v1/ai/generate/speech", {"text": text, "model": "grok", "language": language})["audio_url"]


def lip_sync(video_url, audio_url):
    job = post("/v1/video/lip-sync", {"video_url": video_url, "audio_url": audio_url})
    status = job
    while status["status"] in ("queued", "processing"):
        time.sleep(5)
        status = requests.get(f"{API}{job['poll_url']}", headers=H, timeout=60).json()
    if status["status"] != "completed":
        raise RuntimeError(status.get("error"))
    return status["output_url"]


source = "https://example.com/keynote.mp4"
text = transcribe("https://example.com/keynote.mp3")
for lang in ["es", "fr", "de"]:
    print(lang, lip_sync(source, speak(translate(text, lang), lang)))
```

---

## Notes per step

| Step | Price | Limits |
|------|-------|--------|
| `POST /v1/ai/transcribe` | $0.006 per started minute | up to 200 MB / 240 min |
| `POST /v1/ai/translate` | not charged, rate-limited by tier | `text` up to 10,000 characters |
| `POST /v1/ai/generate/speech` | `grok` $0.015 per 1000 characters, at least 1000 per request | `grok` 5000 characters, `ida-voice` 1200 |
| `POST /v1/video/lip-sync` | `musetalk` $0.003/s, `facefusion` $0.01/s | 60 s / 120 s of audio per clip |

Split long videos into clips within the lip-sync limit. The lip-sync call is asynchronous; see [AI Lip-Sync](/api/lip-sync) for the parameters and errors.
