# AI Lip-Sync

Re-animate the mouth in a face video so that it follows a new audio track. The API is asynchronous: submit, then poll.

The published SDKs have no lip-sync method, so the examples use plain HTTP.

## Engine Comparison

| `model` | Name | Max audio length | USD per second | Status |
|---------|------|-----------------:|---------------:|--------|
| `musetalk` (default) | FOTOhub Sync Fast | 60 s | $0.003 | Available |
| `latentsync` | FOTOhub Sync HD | 30 s | $0.025 | Temporarily unavailable (`503`, not charged) |
| `facefusion` | FOTOhub Sync Ultra | 120 s | $0.01 | Available |

[`GET /v1/video/lip-sync/models`](#list-available-models) returns the live prices and `available` flags. For lip-sync from the Kling family see [`kling-lipsync`](/api/video-generation).

---

## Generate Lip-Synced Video

### Endpoint

```
POST /v1/video/lip-sync
```

**Authentication:** Bearer token (API key)  
**Billing:** USD from your prepaid wallet, per second of audio

### Request Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `video_url` | string | **Yes** | — | Public HTTPS link to the face video, up to 256 MB. A face must be visible. |
| `audio_url` | string | **Yes** | — | Public HTTPS link to the audio, up to 50 MB. |
| `model` | string | No | `musetalk` | See the table above. |
| `max_seconds` | number | No | — | Ceiling on billed seconds. If the audio is longer, the start is refused with `409 price_changed`. |
| `duration` | number | No | — | Your own estimate; it is not billed. |

The server measures the audio and bills that length, rounded up to 0.1 s (at least 1 s). Audio longer than the model's maximum is refused, not trimmed. The output is MP4.

### Request Example

::: code-group

```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/video/lip-sync \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"video_url": "https://example.com/presenter.mp4", "audio_url": "https://example.com/narration.mp3"}'
```

```python [Python]
import os, time, requests

API = "https://apis.fotohub.app"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

job = requests.post(f"{API}/v1/video/lip-sync", headers=H, timeout=180, json={
    "video_url": "https://example.com/presenter.mp4",
    "audio_url": "https://example.com/narration.mp3",
    "model": "musetalk",
}).json()

status = job
while status["status"] in ("queued", "processing"):
    time.sleep(5)
    status = requests.get(f"{API}{job['poll_url']}", headers=H, timeout=60).json()

if status["status"] == "completed":
    open("synced.mp4", "wb").write(requests.get(status["output_url"], timeout=300).content)
else:
    print(status["error"], status.get("refunded"))
```

```typescript [TypeScript]
const API = "https://apis.fotohub.app";
const H = { Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`, "Content-Type": "application/json" };

const job: any = await (await fetch(`${API}/v1/video/lip-sync`, {
  method: "POST",
  headers: H,
  body: JSON.stringify({
    video_url: "https://example.com/presenter.mp4",
    audio_url: "https://example.com/narration.mp3",
  }),
})).json();

let status: any = job;
while (status.status === "queued" || status.status === "processing") {
  await new Promise((r) => setTimeout(r, 5000));
  status = await (await fetch(`${API}${job.poll_url}`, { headers: H })).json();
}
console.log(status.status, status.output_url ?? status.error);
```

:::

### Response

```json
{
  "operation": "lip-sync",
  "job_id": "0b6c...",
  "status": "queued",
  "model": "musetalk",
  "duration_billed_seconds": 10.0,
  "duration_measured_seconds": 9.96,
  "duration_requested_seconds": null,
  "poll_url": "/v1/video/lip-sync/status/0b6c...",
  "cost_usd": 0.03,
  "currency": "USD",
  "billing": { "cost_usd": 0.03, "balance_usd": 12.38, "currency": "USD" }
}
```

---

## Check Job Status

### Endpoint

```
GET /v1/video/lip-sync/status/{job_id}
```

| `status` | Fields |
|----------|--------|
| `queued`, `processing` | `progress` |
| `completed` | `output_url` (signed, valid for `expires_in` = 3600 seconds; poll again for a new one), `progress` |
| `failed` | `error`, `refunded`, sometimes `error_code` (for example `no_face_detected`) |

A failed job is refunded to your wallet.

### Error Response

Refusals before the charge answer `{"detail": {"error": "...", "message": "...", "charged": false}}`.

| Status | `error` | Meaning |
|--------|---------|---------|
| 400 | `audio_unreachable`, `video_unreachable`, `audio_unreadable` | The file could not be fetched or read |
| 402 | `insufficient_funds` | The wallet cannot cover the charge |
| 409 | `price_changed` | The audio is longer than `max_seconds` |
| 413 | `audio_too_large`, `video_too_large` | File over the size limit |
| 422 | `invalid_model`, `audio_too_long`, no face found | Change the request |
| 503 | `temporarily_unavailable` | Retry after `Retry-After` |

---

## List Available Models

### Endpoint

```
GET /v1/video/lip-sync/models
```

Needs an API key, free.

```bash
curl -H "Authorization: Bearer $FOTOHUB_API_KEY" https://apis.fotohub.app/v1/video/lip-sync/models
```

Each entry has `id`, `name`, `quality`, `max_duration_seconds`, `price_usd_per_second` and `available`.

---

## Tips for Best Results

- Use a front-facing, evenly lit face with stable footage.
- Use clean speech from a single speaker; separate music first ([stems](/api/music-audio#stems-mastering-and-dubbing)).
- Draft with `musetalk`, then render the final version with `facefusion`.
- Only process faces and voices you have permission to use.
