# AI Video Sound Design & Foley Generation

Add sound effects and music to a silent clip: generate the audio with the API, then mix it yourself with FFmpeg. There is no single call that scores a video, and no batch endpoint.

---

## 1. Write the sound cues

List what should be heard and when, for example: rain for the whole clip, footsteps from 2.4 s, an impact at 11.5 s.

## 2. Generate effects and music

```python
import os, requests

API = "https://apis.fotohub.app"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}


def audio(path, body, out):
    r = requests.post(f"{API}{path}", headers=H, json=body, timeout=600)
    r.raise_for_status()
    with open(out, "wb") as f:
        f.write(requests.get(r.json()["audio_url"], timeout=120).content)


audio("/v1/ai/generate/sfx", {"prompt": "heavy night rain on asphalt, distant traffic", "duration": 15}, "rain.mp3")
audio("/v1/ai/generate/sfx", {"prompt": "boots stepping through puddles", "duration": 3}, "steps.mp3")
audio("/v1/ai/generate/music", {"prompt": "slow dark synth pad, tense", "duration": 30}, "music.mp3")
```

| Call | Price | Limits |
|------|-------|--------|
| `POST /v1/ai/generate/sfx` | $0.040193 per request | `duration` up to 30 s |
| `POST /v1/ai/generate/music` | $0.107181 per track | `duration` 10-300 s; at least 30 s is rendered |

## 3. Mix with FFmpeg

```bash
ffmpeg -i video.mp4 -i rain.mp3 -i steps.mp3 -i music.mp3 -filter_complex \
  "[1:a]volume=0.6[r];[2:a]adelay=2400|2400[s];[3:a]volume=0.3[m];[r][s][m]amix=inputs=3:duration=longest:normalize=0[a]" \
  -map 0:v -map "[a]" -c:v copy -shortest scored.mp4
```

## Alternatives

- Video models that generate their own audio: see [Video Generation](/api/video-generation).
- A soundtrack chosen from the picture: [Music Editing](/api/music-edit).
- Parameters and more models: [Music & Audio](/api/music-audio).
