# Video quickstart

Video is **asynchronous and billed per second of output** (Seedance per output token), which makes it the most
expensive thing to get wrong: check the price before your first call.

> Prerequisite: a key and a funded wallet — see the [Quickstart](/guides/quickstart).

## Submit

```
POST https://apis.fotohub.app/v1/ai/generate/video
```

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/video \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "seedance-2-0-mini",
    "prompt": "a slow dolly across a rainy neon street at night",
    "duration": 5,
    "aspect_ratio": "16:9",
    "resolution": "480p"
  }'
```

| Field | Notes |
|---|---|
| `prompt` | Required. |
| `model` | Required in practice: any id from `GET /v1/models?category=video`. |
| `duration` | Seconds. This multiplies the bill. |
| `aspect_ratio` | `16:9`, `9:16`, `1:1`. |
| `resolution` | One the model supports, e.g. `480p`, `720p`. |
| `image_url` | Optional first frame, for image-to-video. |

The answer is `202` with `job_id`, `poll_url` and `cost_usd`.

## Poll

```
GET https://apis.fotohub.app/v1/ai/generate/video/{job_id}
```

until `status` is `completed` (then read `video_url`) or `failed` (then read `error` and `refunded`).

The Python SDK does submit and poll in one call:

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")
video = client.generate_seedance(
    "a slow dolly across a rainy neon street at night",
    model="seedance-2-0-mini",
    duration=5,
    resolution="480p",
)
print(video["video_url"])
```

## What per-second billing means in practice

A 5-second clip (`GET /v1/pricing` is the live list):

| Model | Resolution | 5-second clip |
|---|---|---|
| `seedance-2-0-mini` | 480p | ~$0.18 |
| `hailuo-h3-lite` | 768p | ~$0.24 |
| `seedance-2-0-mini` | 720p | $0.38 |
| `kling-3.0` | 720p | ~$0.51 |
| `kling-4.0` | 1080p | ~$1.42 |
| `seedance-2-0-pro` | 4K | ~$3.92 |

`veo-3.1-fast` accepts 4, 6 or 8 seconds: 6 seconds at 720p is about $0.58.

## Seedance models take a wider parameter set

| Field | Notes |
|---|---|
| `duration` | 2.0: 4-15 s. 2.5 and 2.6: 4-30 s. 1.0 Pro Fast: 5-10 s. Out-of-range values are clamped and billed as clamped (2.5 refuses them). |
| `resolution` | 480p and 720p on most; 1080p and 4K on `seedance-2-0-pro` and `seedance-2-6`. Unsupported values are a `400`. |
| `aspect_ratio` | also `4:3`, `3:4`, `21:9`, `adaptive`. |
| `generate_audio` | Native soundtrack. |
| `image_url` / `last_frame_url` | First and final frame. |
| `reference_images` / `_videos` / `_audios`, `asset_ids` | 2.x models, see the [reference](/api/video-generation#seedance-2-5-—-long-clips-video-editing). |

## Next

[Video Generation reference](/api/video-generation) ·
[Webhooks](/guides/webhooks) ·
[3D quickstart](/guides/quickstart-3d)
