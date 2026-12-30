# Image Processing

Single-purpose operations on a picture you already have: color grading, enhancement, denoising, colorizing,
face restoration and depth maps. Each request takes a public `https` image URL (up to 50 MB) and returns a
result URL. These routes have no SDK methods, so call them over HTTP.

## Endpoints

| Endpoint | What it does | USD |
|----------|--------------|----:|
| `POST /v1/images/color-grade` | Presets and manual color adjustments | 0.053591 |
| `POST /v1/images/enhance` | One-pass auto enhancement | 0.053591 |
| `POST /v1/images/denoise` | Noise reduction | 0.053591 |
| `POST /v1/images/colorize` | Colorize black and white photos | 0.042872 |
| `POST /v1/images/face-restore` | Restore faces | 0.080386 |
| `POST /v1/images/depth-map` | Depth map from one image | 0.107181 |

**Authentication:** `Authorization: Bearer YOUR_API_KEY`. A failed operation is refunded.

Related: [Background Removal](/api/background-removal), [Upscale Pro](/api/upscale-pro),
[`/stability/*` tools](/api/image-editing#image-studio-stability-ai-tools).

Depth, and other vision work, can run on servers in the United States.

## Calling an operation

::: code-group

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/images/color-grade" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/photo.jpg", "preset": "cinematic"}'
```

```python [Python]
import os
import httpx

res = httpx.post(
    "https://apis.fotohub.app/v1/images/color-grade",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    json={"image_url": "https://example.com/photo.jpg", "preset": "cinematic"},
    timeout=120,
)
res.raise_for_status()
print(res.json()["output_url"])
```

```typescript [TypeScript]
const res = await fetch("https://apis.fotohub.app/v1/images/color-grade", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ image_url: "https://example.com/photo.jpg", preset: "cinematic" }),
});
const data = await res.json();
console.log(data.output_url);
```

:::

## Response

```json
{
  "operation": "color-grade",
  "cost_usd": 0.053591,
  "currency": "USD",
  "billing": { "method": "wallet", "cost_usd": 0.053591, "balance_usd": 49.89, "currency": "USD" },
  "output_url": "https://s1.fotohub.app/storage/v1/object/public/photos/gpu-outputs/processed/abc.jpg",
  "width": 2048,
  "height": 1365,
  "size": 412345
}
```

`width` and `height` are returned by `color-grade`, `enhance` and `denoise`.

## Color Grading

```
POST /v1/images/color-grade
```

Give a `preset`, at least one manual value, or both.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `image_url` | string | required | Source image |
| `preset` | string | | `cinematic`, `warm`, `cool`, `vintage`, `noir`, `teal_orange`, `pastel`, `sepia`, `matte`, `faded`, `dramatic`, `hdr`, `cross_process`, `bleach_bypass` |
| `temperature`, `tint`, `saturation`, `contrast` | number | | -100 to 100 |
| `output_format` | string | `jpeg` | `jpeg`, `png`, `webp` |

## AI Enhancement

```
POST /v1/images/enhance
```

Auto contrast, white balance and a light sharpen in one fixed pass. Send `image_url` and optionally
`output_format`.

## AI Denoising

```
POST /v1/images/denoise
```

`image_url`, `strength` (0.1 to 1.0, default 0.5), `output_format`.

## Colorize B&W Images

```
POST /v1/images/colorize
```

`image_url`, `output_format`.

## Face Restoration

```
POST /v1/images/face-restore
```

`image_url`, `upscale` (1 to 4, default 1), `output_format` (default `png`). Restoration uses one fixed model.

## Depth Map Estimation

```
POST /v1/images/depth-map
```

`image_url`, `output_type` (`grayscale` default, or `colored`), `output_format` (`png` default, or `webp`).
`raw` depth is not offered and answers `400` without charging.

## Tags, embeddings and batches

Tagging, embeddings and batch processing are not offered on these routes. For labels use
[`POST /v1/ai/analyze/image`](/api/image-analysis); for many images, send parallel requests.

## Errors

| Status | When | Charged? |
|--------|------|----------|
| 400 | Missing or unreachable `image_url`, nothing to apply, `raw` depth | No |
| 401 | Missing or invalid key | No |
| 402 | The wallet cannot cover the operation | No |
| 422 | A value out of range | No |
| 502 / 503 / 504 | The operation failed | Refunded |

See [Errors](/api/errors).
