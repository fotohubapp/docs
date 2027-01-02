# Video Generation

Generate AI video from a text prompt or a source image: text-to-video, image-to-video, reference-to-video, video-to-video editing, avatars, lip sync and motion control.

**Every video request is asynchronous.** You get a `job_id` back, then poll `GET /v1/ai/generate/video/{job_id}` until `status` is `completed`.

::: warning Live model list
`GET https://apis.fotohub.app/v1/models?category=video` lists the models that are switched on, with their limits; prices come from `GET /v1/pricing`. A switched-off model answers `400 model_not_available` with alternatives.
:::

## Endpoint

```
POST /v1/ai/generate/video
GET  /v1/ai/generate/video/{job_id}
```

**Authentication:** Bearer token (API key)  
**Billing:** prepaid USD from your wallet, per second of output, or per 1000 output tokens for the Seedance family. No credits.

## Quick start

```bash
# 1. Submit
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "seedance-2-0-mini", "prompt": "A golden retriever running through a sunlit meadow, slow motion", "duration": 5, "resolution": "720p"}'

# 2. Poll with the job_id from the answer
curl "https://apis.fotohub.app/v1/ai/generate/video/$JOB_ID" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

With the SDKs, `generate_seedance` / `generateSeedance` submit, poll and return the finished job:

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

video = client.generate_seedance(
    prompt="A golden retriever running through a sunlit meadow, slow motion",
    model="seedance-2-0-mini",
    duration=5,
    resolution="720p",
)
print(video["video_url"])
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });

const video = await client.generateSeedance({
  prompt: "A golden retriever running through a sunlit meadow, slow motion",
  model: "seedance-2-0-mini",
  duration: 5,
  resolution: "720p",
});
console.log(video.video_url);
```

:::

::: warning `generate_video` does not wait for queued jobs
`generate_video` / `generateVideo` only polls when the submit answer says `"status": "processing"` (`grok-imagine-video-1.5`). Seedance and producer models answer `"queued"`, so it returns without a `video_url`. Use `generate_seedance` / `generateSeedance` (it polls any `job_id`, producer models included; it sends `generate_audio: false` unless you set it), or poll yourself. Always pass `model`: the built-in default of `generate_video` is a switched-off model.
:::

## Request Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `prompt` | string | **Yes** | — | Subject, action, style, camera movement, lighting. |
| `model` | string | No | `seedance-2-0-mini` | See [Model Pricing](#model-pricing) |
| `duration` | integer | No | `5` | Seconds. Allowed range depends on the model, see [below](#duration-is-snapped-before-it-is-billed). |
| `resolution` | string | No | `720p` | One of the model's resolutions. Hailuo models take `768p` or `1080p`, so set it for them. |
| `aspect_ratio` | string | No | `16:9` | `16:9`, `9:16`, `1:1` (Seedance also `4:3`, `3:4`, `21:9`, `adaptive`). |
| `image_url` | string | No | — | Public HTTPS URL of the first frame (image-to-video). |
| `last_frame_url` | string | No | — | Last frame, where the model supports it. |
| `reference_images` | array | No | — | Seedance 2.x and `pixverse-v7` (1-10 URLs, not together with `image_url`). |
| `generate_audio` | boolean | No | `false` for Seedance, `true` for producer models | Native soundtrack. |
| `multi_shot` | object | No | — | Kling multi-shot models, see [Multi-shot](#multi-shot). |
| `output` | object | No | — | Also [deliver the file to your bucket](/guides/bucket-delivery). |

## Response Format

### Accepted (202)

```json
{
  "model": "seedance-2-0-mini",
  "job_id": "8f1c2d3e-4b5a-6c7d-8e9f-0a1b2c3d4e5f",
  "status": "queued",
  "cost_usd": 0.38115,
  "currency": "USD",
  "billing": { "cost_usd": 0.38115, "balance_usd": 41.35085, "currency": "USD" },
  "duration": 5,
  "resolution": "720p",
  "poll_url": "https://apis.fotohub.app/v1/ai/generate/video/8f1c2d3e-4b5a-6c7d-8e9f-0a1b2c3d4e5f"
}
```

The wallet is charged at submit: `cost_usd` is what left it, `billing.balance_usd` what remains. Seedance answers also carry `aspect_ratio`, `generate_audio`, `task_type`, `estimated_seconds` and `billing.breakdown` (`output_tokens`, `amount_usd`).

`grok-imagine-video-1.5` answers `200` with `"status": "processing"` and a `job_id`; poll it the same way.

### Finished job

```json
{
  "job_id": "8f1c2d3e-4b5a-6c7d-8e9f-0a1b2c3d4e5f",
  "model": "seedance-2-0-mini",
  "status": "completed",
  "progress": 100,
  "video_url": "https://s1.fotohub.app/storage/v1/object/sign/api-generations/...",
  "thumbnail_url": null,
  "cost_usd": 0.38115,
  "currency": "USD",
  "duration": 5,
  "resolution": "720p",
  "aspect_ratio": "16:9"
}
```

A failed job has `"status": "failed"`, `error` and `refunded`.

## Model Pricing

Read off `GET /v1/pricing`; that endpoint is the authority.

| Model ID | Producer | USD per second | Length | Resolutions |
|----------|----------|---------------:|--------|-------------|
| `hailuo-h3-lite` | MiniMax | $0.031133 – $0.072643 | 4-15 s | 480p, 768p, 1080p |
| `pixverse-v7` | PixVerse | $0.044475 – $0.17197 | 3-30 s | 480p, 720p, 1080p |
| `hailuo-h3-highspeed` | MiniMax | $0.048923 – $0.108223 | 4-15 s | 480p, 768p, 1080p |
| `vega-1.5-lite` | Vega | $0.054853 – $0.216445 | 2-30 s | 480p, 720p, 1080p |
| `pixverse-v6-max` | PixVerse | $0.0593 – $0.1186 | 1-15 s | 720p, 1080p |
| `hailuo-h3-max` | MiniMax | $0.060783 – $0.120083 | 5-15 s | 480p, 768p, 1080p |
| `kling-4.5-preview` | Kling AI | $0.080055 – $0.2965 | 3-45 s | 480p, 720p, 1080p |
| `veo-omni-1.2-flash` | Google | $0.084503 – $0.126013 | 3-15 s | 360p, 720p, 1080p |
| `veo-3.1-fast` | Google | $0.096363 – $0.120083 | 4, 6, 8 s | 720p, 1080p |
| `hailuo-h3` | MiniMax | $0.096363 – $0.120083 | 4-15 s | 768p, 1080p |
| `magi-2.0` | Sand AI | $0.096363 | 4-30 s | 1080p (send `resolution`) |
| `kling-3.0`, `kling-3.0-omni`, `kling-o1` | Kling AI | $0.102293 – $0.134908 | 3-15 s | 720p, 1080p |
| `kling-4.0-flash` | Kling AI | $0.114153 – $0.152698 | 3-20 s | 720p, 1080p |
| `kling-3.0-turbo` | Kling AI | $0.134908 – $0.169005 | 3-15 s | 720p, 1080p |
| `grok-imagine-video-1.5` | xAI | $0.14 | up to 15 s | — |
| `kling-4.0`, `kling-4.0-omni` | Kling AI | $0.18976 – $0.283158 | 3-30 s | 720p, 1080p |
| `veo-3.1` | Google | $0.240165 | 4, 6, 8 s | 720p, 1080p |

Seedance is metered per 1000 output tokens:

| Model ID | USD per 1K tokens | Length | Resolutions | 5 s at 720p |
|----------|------------------:|--------|-------------|------------:|
| `seedance-1-0-pro-fast-251015` | $0.001 | 5-10 s | 480p, 720p, 1080p | $0.1089 |
| `seedance-2-0-mini` | $0.0035 | 4-15 s | 480p, 720p | $0.38115 |
| `seedance-2-0-fast` | $0.0056 | 4-15 s | 480p, 720p | $0.60984 |
| `seedance-2-0-pro` | $0.004 – $0.0077 | 4-15 s | 480p, 720p, 1080p, 4K | $0.7623 |
| `seedance-2-5` | $0.0107 | 4-30 s | 480p, 720p | $1.16523 |
| `seedance-2-6` | $0.0052 – $0.0128 | 4-30 s | 720p, 1080p, 4K | $1.2636 |

`seedance` is accepted as an alias of `seedance-2-0-mini`. The token formula is in the [pricing guide](/guides/pricing#seedance-priced-per-output-token).

### Kling: resolution and price {#kling-v3-mode-and-price}

Kling models are priced per second by `resolution` (`720p` or `1080p`); the Kling V3 ids and their `mode` parameter are switched off.

### Duration is snapped before it is billed

- **Seedance**: a length outside the model's range is clamped into it; you are billed for the clamped value. `seedance-2-5` rejects `3` and `31` with a `400`.
- **Producer models**: a length outside the table is refused with `400 invalid_duration` before any charge. `veo-3.1` and `veo-3.1-fast` accept only 4, 6 or 8 (default 6). `kling-o1` without an image accepts only 5 or 10.
- **Grok**: capped at 15 s.

The `duration` in the answer is what is rendered and billed.

### Failures do not cost money

The wallet is charged when the job is submitted and refunded automatically if no file is produced:

- **Refused before the provider is called** (empty wallet `402`, unknown model, bad parameter): nothing is taken.
- **Rejected at submit**: the charge is reversed first and the message says no charge was made.
- **Failed after submit**: the next poll shows `"status": "failed"` and `"refunded": true`, and so does every later one. `"refunded": false` means the charge is not back yet: poll again, and contact support if it stays `false`.

If a refund could not be completed, the message says your wallet was charged and to contact support, so never infer a refund from the status code alone.

## Producer models

[Producer video models](/api/models#producer-models) (Google, Kling AI, MiniMax, PixVerse, Vega, Sand AI) use the same endpoint and answer `202`. `callback_url` is not supported for them: poll `poll_url`.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "kling-4.0", "prompt": "a sailboat at sunset", "duration": 5, "resolution": "720p", "aspect_ratio": "16:9"}'
```

### Avatar

`kling-avatar` animates a portrait to an audio track ($0.134908 per second, 2-300 s). The price follows the measured audio length.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "kling-avatar", "prompt": "friendly presenter", "image_url": "https://example.com/face.jpg", "audio_url": "https://example.com/voice.mp3"}'
```

### Lip sync

`kling-lipsync` ($0.00593 per second, billed in 5-second blocks) first needs the face to move: detect faces (free), then send the session and face back within 24 hours.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video/faces" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"video_url": "https://example.com/talk.mp4"}'
# -> {"face_session_id": "...", "video_seconds": 8.2, "faces": [{"face_id": "0", ...}]}

curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "kling-lipsync", "face_session_id": "...", "face_id": "0", "audio_url": "https://example.com/voice.mp3", "sound_start_ms": 0, "sound_end_ms": 8000, "prompt": "lip sync"}'
```

#### `POST /v1/ai/generate/video/faces`

Free. Body: `video_url` (public HTTPS, 1-60 seconds, up to 250 MB). Answer: `face_session_id`, `video_seconds` and `faces`, each with `face_id`, `image`, `start_ms` and `end_ms`. A session belongs to your account and lives 24 hours. Limit: 30 detections per hour and 100 per day. `422` means no clearly visible face was found.

| Lip-sync field | Notes |
|---|---|
| `face_session_id`, `face_id` | Required, from the call above. |
| `audio_url` | Required: the new speech. |
| `sound_end_ms` | Required. End of the part of the audio to use. |
| `sound_start_ms` | Start of that part (default 0). |
| `sound_insert_ms` | Where in the video the speech starts. |
| `sound_volume`, `original_audio_volume` | 0-10. |

### Motion control

`kling-motion-3.0` ($0.203103/s) and `kling-motion-2.6` ($0.134908/s) move the person in `image_url` like the one in `video_url`. `character_orientation` is `video` (default) or `image` (reference video up to 10 s). `keep_original_sound` is `no` (default) or `yes`.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "kling-motion-3.0", "prompt": "same dance", "image_url": "https://example.com/person.jpg", "video_url": "https://example.com/dance.mp4"}'
```

### Multi-shot

`kling-4.5-preview`, `kling-4.0`, `kling-4.0-omni`, `kling-4.0-flash`, `kling-3.0` and `kling-3.0-omni` accept `multi_shot`: 1-6 shots whose durations add up to `duration`, or `"shot_type": "intelligence"` with a `prompt`.

```json
{"model": "kling-4.0", "duration": 10,
 "multi_shot": {"shot_type": "customize",
   "shots": [{"prompt": "wide shot of the harbour", "duration": 4}, {"prompt": "close-up of the captain", "duration": 6}]}}
```

### Regenerate in 2K

`hailuo-h3-regen` ($0.060783/s) re-renders one of your finished `hailuo-h3` videos within 24 hours: send `source_job_id`.

## Image-to-Video

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "veo-3.1-fast", "prompt": "The subject slowly turns their head and smiles", "image_url": "https://example.com/portrait.jpg", "duration": 6, "resolution": "1080p"}'
```

---

## Seedance 2.5 — long clips, video editing

`seedance-2-5` produces a **30-second clip in a single request** (as does the newer
`seedance-2-6`, which also renders 1080p and 4K) and takes an existing video as input. It is
also the one Seedance tier where **native audio costs nothing extra** — the
per-second rate is identical with `generate_audio` on or off.

| | |
|---|---|
| **Model ID** | `seedance-2-5` |
| **Duration** | any integer **4-30** seconds (`3` and `31` are rejected with a 400) |
| **Resolution** | `480p`, `720p` — **1080p and 4K are not supported** and return a 400 |
| **Frame rate** | 24 fps |
| **Price** | **$0.0107 per 1000 output tokens**, at either resolution |
| **Price with a video reference** | **$0.0064 per 1000 tokens**, on the seconds of the source clips plus the seconds of the result; see [below](#extend-an-existing-video) |
| **Audio** | native, **included in the price** |
| **References** | up to **30 images**, **10 videos**, **10 audio clips** |
| **Output container** | `mp4` (default) or `mov` |
| **Mode** | asynchronous — returns `202` + `job_id`, poll or use a webhook |

The rate is flat per token, so resolution and duration reach the price through the
token count: `tokens = floor(tokens_per_frame × (24 × seconds + 1))`, where
`tokens_per_frame` is 400.3125 at 480p and 900 at 720p.

| What | Tokens | Cost |
|------|-------:|-----:|
| 30s @ 720p | 648 900 | **$6.943230** |
| 30s @ 480p | 288 625 | $3.088288 |
| 30s @ 720p from a 30s source video | 1 296 900 | $8.300160 |
| 5s @ 720p | 108 900 | $1.165230 |
| 5s @ 480p | 48 437 | $0.518276 |

Draft at 480p and finish at 720p: a 5-second 480p test is 52 cents against $6.94
for the finished 30-second clip. `POST /v1/billing/estimate` prices an exact
duration if you would rather not do the arithmetic.

::: warning 720p ceiling
2.5 is not a superset of 2.0 Pro. It reaches 30 seconds but stops at 720p, while
`seedance-2-0-pro` reaches 4K but stops at 15 seconds. Sending `resolution: "1080p"`
to `seedance-2-5` returns a 400 rather than silently downgrading, because the price
scales with resolution and a silent downgrade would mean charging for pixels you
never received.
:::

### Parameters (Seedance-only)

These are accepted in addition to the [standard parameters](#request-parameters) above.

| Parameter | Type | Description |
|-----------|------|-------------|
| `generate_audio` | boolean | Native soundtrack. Free on 2.5 — the per-second rate is the same either way. Alias: `audio`. |
| `image_url` | string | First frame (image-to-video). |
| `last_frame_url` | string | Final frame. With `image_url` this becomes a first+last frame interpolation. |
| `reference_images` | array | Up to 30. URLs, or `{"mimeType": "...", "base64": "..."}` objects. |
| `reference_videos` | array | Up to 10. Attaching one switches the request to reference / editing / extension mode, and its seconds [count towards the price](#extend-an-existing-video). |
| `reference_audios` | array | Up to 10. Requires at least one image or video reference. |
| `asset_ids` | array | Pre-registered `asset://` portrait IDs — see [face consistency](#face-consistency-asset-ids). |
| `output_format` | string | `"mp4"` (default) or `"mov"`. |
| `smart_ratio` | boolean | Let the model pick the aspect ratio. Equivalent to `aspect_ratio: "adaptive"`. |
| `smart_duration` | boolean | Let the model pick the duration. Equivalent to `duration: -1`. |
| `callback_url` | string | HTTPS URL POSTed once the job reaches a terminal state, with the same body as the poll route. Retried at 1s/2s/4s on a non-2xx, then dropped. Alias: `webhook_url`. |
| `negative_prompt` | string | Recorded on the job. |
| `seed` | integer | Recorded on the job. |
| `aspect_ratio` | string | `16:9`, `9:16`, `1:1`, `4:3`, `3:4`, `21:9`, or `adaptive`. |

`quality` (alias of `resolution`), `image_urls` (`[first]` or `[first, last]`),
`video_urls` and `audio_urls` are accepted as aliases so an integration written
against a Seedance reseller's API works by changing only the base URL and key.

### Task types and locked parameters

2.5 infers what you are asking for from the prompt and the attached media, and three
of the five task types then **fix** `aspect_ratio` (and for editing, `duration`) to
whatever the input clip has. FOTOhub resolves those locks before billing and returns
the effective values on the `202`, so you are charged for what is actually rendered.

| Task type | Triggered by | Locked |
|-----------|--------------|--------|
| `t2v` | prompt only | — |
| `reference` | any image / video / `asset_ids` attached | — |
| `frames` | `image_url` and/or `last_frame_url` | `aspect_ratio` → `adaptive` |
| `editing` | a reference video + edit wording ("remove the…", "replace the…") | `aspect_ratio` → `adaptive`, `duration` → source length |
| `extension` | a reference video + extension wording ("extend forward", "continue the video") | `aspect_ratio` → `adaptive` |

The `202` response includes `"task_type"` so you can confirm which one was inferred.

::: tip duration: -1
Send `duration: -1` (or `smart_duration: true`) to match the source clip's length.
Because the real length is unknown until the clip is decoded, the request is billed
at the 30-second ceiling and `duration_requested: -1` is echoed back on the `202`.
:::

### Generate a 30-second clip

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

video = client.generate_seedance(
    prompt=(
        "A chef plates a dish in a warm restaurant kitchen: hands dust herbs over "
        "seared scallops, steam rises, the camera pushes in slowly. Ambient kitchen "
        "sounds and a low jazz bed."
    ),
    model="seedance-2-5",
    duration=30,
    resolution="720p",
    aspect_ratio="16:9",
    generate_audio=True,
)

print(video["video_url"])       # already finished — submit + poll handled for you
print(video["duration"])         # 30
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });

const video = await client.generateSeedance({
  prompt:
    "A chef plates a dish in a warm restaurant kitchen: hands dust herbs over " +
    "seared scallops, steam rises, the camera pushes in slowly. Ambient kitchen " +
    "sounds and a low jazz bed.",
  model: "seedance-2-5",
  duration: 30,
  resolution: "720p",
  aspect_ratio: "16:9",
  generate_audio: true,
});

console.log(video.video_url);    // already finished
console.log(video.duration);     // 30
```

```bash [cURL]
# Submit — returns 202 with a job_id and poll_url
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "A chef plates a dish in a warm restaurant kitchen, steam rising, camera pushes in slowly",
    "model": "seedance-2-5",
    "duration": 30,
    "resolution": "720p",
    "aspect_ratio": "16:9",
    "generate_audio": true
  }'

# Poll until status is "completed"
curl "https://apis.fotohub.app/v1/ai/generate/video/$JOB_ID" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

:::

Submit response (`202`):

```json
{
  "model": "seedance-2-5",
  "job_id": "8f1c2d3e-4b5a-6c7d-8e9f-0a1b2c3d4e5f",
  "status": "queued",
  "cost_usd": 6.94323,
  "currency": "USD",
  "billing": {
    "cost_usd": 6.94323,
    "balance_usd": 34.78762,
    "currency": "USD",
    "method": "wallet",
    "model": "prepaid",
    "breakdown": {
      "currency": "USD",
      "rate_usd_per_second": 0.231441,
      "duration_seconds": 30,
      "resolution": "720p",
      "audio": true,
      "video_input": false,
      "amount_usd": 6.94323,
      "pricing_type": "per_second",
      "pricing_basis": "tokens",
      "output_tokens": 648900
    }
  },
  "duration": 30,
  "resolution": "720p",
  "aspect_ratio": "16:9",
  "generate_audio": true,
  "task_type": "t2v",
  "estimated_seconds": 240,
  "poll_url": "https://apis.fotohub.app/v1/ai/generate/video/8f1c2d3e-4b5a-6c7d-8e9f-0a1b2c3d4e5f"
}
```

### Edit an existing video

Attach a reference video and describe the change. The output keeps the source
geometry and length, so `aspect_ratio` and `duration` are resolved for you.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Replace the grey sky with a clear blue sky and warm afternoon light",
    "model": "seedance-2-5",
    "resolution": "720p",
    "reference_videos": ["https://s1.fotohub.app/storage/v1/object/public/videos/source.mp4"],
    "duration": -1
  }'
```

The response reports `"task_type": "editing"` and `"aspect_ratio": "adaptive"`.

### Extend an existing video

Same shape, extension wording instead:

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Extend forward: the camera continues past the doorway into a sunlit courtyard",
    "model": "seedance-2-5",
    "duration": 10,
    "resolution": "720p",
    "reference_videos": ["https://s1.fotohub.app/storage/v1/object/public/videos/source.mp4"]
  }'
```

::: warning The source clip is charged as well
With a source video the rate per token is lower, but the seconds of the source clips count as well as the seconds of
the result: `tokens = floor(tokens_per_frame × (24 × (source + result seconds) + 1))`. This holds for every Seedance
2.0, 2.5 and 2.6 model. Source and result together count as at least 5/3 of the result, rounded up to a whole second,
so a very short source does not make a render cheaper.

| 720p | No source | Source as long as the result | Longest source |
|---|---:|---:|---:|
| `seedance-2-0-pro`, 5 s | $0.7623 | $0.93267 | 15 s: $1.86147 |
| `seedance-2-5`, 10 s | $2.32083 | $2.77056 | 30 s: $5.53536 |

| Per 1000 tokens with a source video | 480p, 720p | 1080p | 4K |
|---|---:|---:|---:|
| `seedance-2-0-mini` | $0.0021 | — | — |
| `seedance-2-0-fast` | $0.0033 | — | — |
| `seedance-2-0-pro` | $0.0043 | $0.0047 | $0.0024 |
| `seedance-2-5` | $0.0064 | — | — |
| `seedance-2-6` | $0.0070 (720p) | $0.0077 | $0.0032 |

We download and measure the clips before the wallet is charged. Each clip is 2 to 15 seconds long on the 2.0 models, 2
to 30 on 2.5 and 2.6, and all clips of a request together stay within the same limit; a file can have 200 MB. A clip
outside these limits, or one we cannot read, is refused before any charge (`detail.charged` is `false`):

| Status | `detail.code` | Reason |
|---|---|---|
| 400 | `invalid_duration` | A clip, or all of them together, is too short or too long |
| 400 | `source_video_unreadable` | Not a video, or its length cannot be read. Send MP4 or MOV |
| 413 | `file_too_large` | Over 200 MB |
| 422 | `source_video_timeout` | The download takes too long |
| 503 | `temporarily_unavailable` | Try again shortly |

`billing.breakdown` shows `video_input` and the `input_video_seconds` that were charged. For an
[estimate](/api/billing#post-v1-billing-estimate) send `has_video_input: true` and `reference_video_durations`, the
length of each clip in seconds; without the lengths the longest source is quoted. Image and audio references do not
change the price.
:::

### Face consistency (asset IDs)

Register a portrait once, then reuse it across generations so the same face appears
in every clip:

```bash
# 1. Register (free — returns {asset_id, uri, status, retention_hours, expires_at})
curl -X POST "https://apis.fotohub.app/v1/ai/assets/register" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://s1.fotohub.app/storage/v1/object/public/photos/face.jpg"}'

# 2. Reuse it
curl -X POST "https://apis.fotohub.app/v1/ai/generate/video" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "The same woman walks through a night market, neon reflections on wet pavement",
    "model": "seedance-2-5",
    "duration": 15,
    "resolution": "720p",
    "asset_ids": ["asset://..."]
  }'
```

The `image_url` must be an HTTPS URL on a FOTOhub host — upload the file first. Asset
IDs are scoped to your account and rejected with a 400 if they belong to someone else.

::: warning Two flags are refused, not ignored
`content_filter: false` and `web_search: true` return a `400`. The upstream provider
accepts any unknown field with a 200, so neither flag does anything — accepting them
silently would let you build on a guarantee that does not exist. `content_filter: true`
is accepted, since standard moderation is what already happens.
:::

### Managing registered faces

A registered virtual portrait is biometric data, and it is treated that way end to
end: it is scoped to your account, it can be listed, and it can be erased on demand
rather than living forever once registered.

#### Automatic expiry: `retention_hours`

Pass an optional `retention_hours` (integer, 1-8760) on `POST /v1/ai/assets/register`
to have the asset delete itself, at the provider and in our records, once it elapses
— use it to honour a data-minimisation policy or a time-boxed consent without having
to remember to call `DELETE` yourself:

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/assets/register" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "image_url": "https://s1.fotohub.app/storage/v1/object/public/photos/face.jpg",
    "retention_hours": 24
  }'
```

```json
{
  "asset_id": "as_9f3c1a2b",
  "uri": "asset://as_9f3c1a2b",
  "status": "Active",
  "source_url": "https://s1.fotohub.app/storage/v1/object/public/photos/face.jpg",
  "retention_hours": 24,
  "expires_at": "2026-08-11T14:00:00Z"
}
```

Omit `retention_hours` and the face is kept until you delete it — the field is
opt-in so an existing integration does not silently start losing faces it depends
on. A background sweep runs every 15 minutes and deletes anything past its
`expires_at`, so expiry is eventually consistent within that window rather than
exact to the second.

#### List your registered faces

```
GET /v1/ai/assets?limit=50&offset=0
```

```bash
curl "https://apis.fotohub.app/v1/ai/assets" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

```json
{
  "assets": [
    {
      "asset_id": "as_9f3c1a2b",
      "uri": "asset://as_9f3c1a2b",
      "source_url": "https://s1.fotohub.app/storage/v1/object/public/photos/face.jpg",
      "asset_type": "Image",
      "status": "Active",
      "source": "public_api",
      "created_at": "2026-08-10T14:00:00Z",
      "retention_hours": 24,
      "expires_at": "2026-08-11T14:00:00Z",
      "purged_at": null
    }
  ],
  "count": 1
}
```

`GET /v1/ai/assets/{asset_id}` returns the same shape for one asset, with its
live status re-checked against the provider.

A `purged_at` timestamp means the face is gone, and it is the final state: the
provider is not re-queried for an erased asset, so the status stays `Deleted`.
`source_url` is cleared at the same time and comes back `null`, so a purged
record cannot be used to reconstruct what was erased.

#### Delete a registered face

```
DELETE /v1/ai/assets/{asset_id}
```

```bash
curl -X DELETE "https://apis.fotohub.app/v1/ai/assets/as_9f3c1a2b" \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Use this to honour an erasure request immediately, rather than waiting on
`retention_hours` or on the asset simply never being reused. The delete happens
at the provider first; the local record is only marked erased once that is
confirmed — so a `200` here means the face is actually gone, not just that we
intend to remove it.

```json
{ "asset_id": "as_9f3c1a2b", "deleted": true, "reason": "deleted" }
```

| Response | Meaning |
|---|---|
| `200 {"deleted": true, "reason": ...}` | Erased just now. |
| `200 {"deleted": true, "already_deleted": true}` | Already erased (by a prior call or by the retention sweep) — deleting twice is not an error. |
| `404` | No asset with that id on your account. Matches `GET` — confirming an id exists for someone else would leak the shared asset pool. |
| `502` | The provider delete failed. Nothing was recorded as deleted, so the asset is untouched and safe to retry. |

::: tip Retrying a 502
A `502` means the face is unchanged — not partially deleted, not deleted locally
but not upstream. Retry the same `DELETE` call; there is no cleanup step to run
first.
:::

---

## Asynchronous Jobs

### Poll Endpoint

```
GET /v1/ai/generate/video/{job_id}
```

`status` moves from `queued` / `processing` to `completed` or `failed`. Video takes from about 30 seconds to several minutes. A failed answer looks like this:

```json
{
  "job_id": "1218d1a9-19ea-48cd-ba2c-f60568d41a50",
  "model": "seedance-2-0-mini",
  "status": "failed",
  "error": "Video generation failed.",
  "refunded": true
}
```

### Submit and Poll Pattern

::: code-group

```python [Python]
import os
import time
import requests

headers = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

submit = requests.post(
    "https://apis.fotohub.app/v1/ai/generate/video",
    headers=headers,
    json={"model": "veo-3.1", "prompt": "Aerial shot of mountains at sunrise", "duration": 8, "resolution": "1080p"},
)
submit.raise_for_status()
job = submit.json()

while True:
    status = requests.get(job["poll_url"], headers=headers).json()
    if status["status"] == "completed":
        print(status["video_url"])
        break
    if status["status"] == "failed":
        raise RuntimeError(status.get("error"))
    time.sleep(10)
```

```typescript [TypeScript]
const headers = {
  Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
  "Content-Type": "application/json",
};

const submit = await fetch("https://apis.fotohub.app/v1/ai/generate/video", {
  method: "POST",
  headers,
  body: JSON.stringify({ model: "veo-3.1", prompt: "Aerial shot of mountains at sunrise", duration: 8, resolution: "1080p" }),
});
if (!submit.ok) throw new Error(await submit.text());
const job = await submit.json();

for (;;) {
  const status = await (await fetch(job.poll_url, { headers })).json();
  if (status.status === "completed") { console.log(status.video_url); break; }
  if (status.status === "failed") throw new Error(status.error);
  await new Promise((r) => setTimeout(r, 10_000));
}
```

:::

### Job Status Values

| Status | Meaning |
|--------|---------|
| `queued`, `processing` | Still working. Keep polling. |
| `completed` | `video_url` is set. |
| `failed` | `error` is set; see `refunded`. |

## Webhook Notifications

### Webhook Setup

For **Seedance** jobs only, pass `callback_url` (alias `webhook_url`) in the request. When the job ends, FOTOhub POSTs the job record to it; a non-2xx answer is retried (3 attempts, 1 and 2 seconds apart). Producer models refuse `callback_url` with a `400`, and `grok-imagine-video-1.5` ignores it: poll those.

### Webhook Payload

The body is the job itself, without an event envelope:

```json
{
  "job_id": "8f1c2d3e-4b5a-6c7d-8e9f-0a1b2c3d4e5f",
  "status": "completed",
  "progress": 100,
  "model": "seedance-2-0-mini",
  "video_url": "https://s1.fotohub.app/storage/v1/object/sign/...",
  "duration": 5,
  "completed_at": "2026-12-27T14:30:00Z"
}
```

A failed job carries `"status": "failed"`, `error` and `refunded`.

::: warning This callback is not signed
It has no signature header. Treat it as a hint: take the `job_id` and confirm with `GET /v1/ai/generate/video/{job_id}` before acting. Only public `https` URLs are called.
:::

### Handling Webhooks

```python
import os
import requests
from flask import Flask, request

app = Flask(__name__)

@app.post("/webhooks/fotohub")
def handle():
    job_id = request.json["job_id"]
    job = requests.get(
        f"https://apis.fotohub.app/v1/ai/generate/video/{job_id}",
        headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    ).json()
    if job["status"] == "completed":
        print(job["video_url"])
    return {"received": True}
```

### Webhook Events

Account webhooks (`POST /v1/console/webhooks`) are a separate, signed channel with an `{event, timestamp, data}` body; see [Webhooks](/api/webhooks). `generation.failed`, `generation.refunded`, `billing.charged` and `billing.refunded` are useful for video bookkeeping. Do not wait for `generation.completed` to learn that a queued video is ready: poll the job.

## Error Responses

| Status | Code | Description |
|:------:|------|-------------|
| `400` | `bad_request` | Invalid parameters. A `duration` or `resolution` outside what the model renders is a `400` for producer models. `model` must be a known ID and `aspect_ratio` a supported format. A switched-off model answers `400` with `model_not_available` and alternatives. |
| `401` | `unauthorized` | Missing or invalid API key. Ensure your `Authorization` header contains a valid `Bearer fh_live_...` token. |
| `402` | `insufficient_funds` | Your wallet cannot cover this render. The body carries `required_usd`, `balance_usd` and `shortfall_usd`, so you can size the top-up exactly. Nothing was charged — no provider was called. |
| `402` | `spend_limit_reached` | The wallet has the money but your own monthly cap does not allow the spend. Raise or clear the cap in the console; `spent_usd` and `limit_usd` are in the body. Distinct from `insufficient_funds` because topping up will not fix it. |
| `400` | `url_blocked` | `image_url` is not a public `https` URL (port 443, no credentials, public host). `detail.field` names it; nothing was charged. See [URL refused](/api/errors#url-refused-400). |
| `424` | — | The provider failed after the request was accepted. The charge is reversed and `detail` (a string) ends with `Your wallet was not charged for this request.`; if the reversal could not be made, the text says so instead. When `detail` contains `PRICING_NOT_CONFIGURED`, the model has no video price configured on our side: use another model or retry later. |
| `429` | `rate_limit_exceeded` | Submitting video is limited to **5 requests per minute**; polling a job you already paid for has its own 60/min budget, so a normal poll loop cannot exhaust the submit allowance. `Retry-After` tells you when to retry. |
| `503` | `PRICING_NOT_CONFIGURED` | MCP (OAuth) connections only: the model has no video price configured on our side. Refused before any charge; sent as `detail.code`. With an API key the same condition is the refunded `424` above. Use another model or retry later. |

### Error Response Example

A `402` from an empty wallet. Every field a client needs to react is present, so
you never have to parse the sentence:

```json
{
  "detail": {
    "error": "insufficient_funds",
    "code": "insufficient_funds",
    "message": "Insufficient funds: this request costs $0.950000 but your balance is $0.120000. Top up your wallet with at least $0.830000 to continue. The FOTOhub API is prepaid: no credits or subscription plan can pay for API usage.",
    "required_usd": 0.95,
    "balance_usd": 0.12,
    "shortfall_usd": 0.83,
    "currency": "USD",
    "charged": false,
    "charged_usd": 0,
    "topup_url": "https://fotohub.app/console/wallet",
    "operation": "generate_video:kling-4.0"
  }
}
```

Branch on `code`, not on the status: `insufficient_funds` and
`spend_limit_reached` are both `402` and need opposite responses — one is fixed
by depositing money, the other by editing a limit you set yourself.

`charged: false` is stated positively on purpose. This 402 is raised **before**
the provider is called, so there is nothing to refund and nothing to reconcile.

::: warning Rate Limits
Submitting a video is limited to **5 requests per minute**, across all video
models. Polling `GET /v1/ai/generate/video/{job_id}` is a separate 60/min budget,
so a render you are already waiting on never costs you a submit slot. Keys also
carry their own `rate_limit_per_minute` (60 by default) which applies on top —
whichever is lower wins. Raise the key limit in the console, or contact sales for
higher submit throughput.
:::

## Tips and Best Practices

::: tip Prompt Engineering for Video
Name the subject, the action, the visual style, the camera movement and the lighting.
:::

::: tip Image-to-Video Best Practices
Use a sharp source image on a public HTTPS URL and keep the prompt consistent with what is visible in it.
:::

::: warning Video is the most expensive thing you can call
A 30-second `seedance-2-5` clip at 720p costs $6.94, and a 30-second `kling-4.0` clip at 1080p about $8.49. Draft short and at low resolution (`seedance-2-0-mini` at 480p, `hailuo-h3-lite`), then re-render only the shot you keep. Check `billing.balance_usd` in loops.
:::

Download finished videos to your own storage, or use [bucket delivery](/guides/bucket-delivery); signed URLs expire.

---

## Related APIs

Looking for more video capabilities? See these related endpoints:

| API | Description | Link |
|-----|-------------|------|
| **Video Editing** | Transcode, merge, stabilize, upscale, effects, watermarks, AI Director | [Video Editing →](/api/video-editing) |
| **Shorts & Clips** | Auto-generate short-form content from long videos  | [Shorts & Clips →](/api/shorts-clips) |
| **Story Studio** | Multi-scene AI story generation with characters, storyboards, and narration | [Story Studio →](/api/story-studio) |
| **Lip-Sync** | Sync lips to audio | [Lip-Sync →](/api/lip-sync) |
