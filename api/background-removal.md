# Background Removal Pro

Remove, replace or blur the background of a picture, or add a shadow to a cut-out. Each request takes a public
`https` image URL and returns a result URL. These routes have no SDK methods, so call them over HTTP.

## Endpoints

| Endpoint | What it does | USD |
|----------|--------------|----:|
| `POST /v1/images/remove-background` | Automatic cut-out | 0.107181 |
| `POST /v1/images/remove-background/advanced` | Cut-out guided by click points, with edge controls | 0.214362 |
| `POST /v1/images/replace-background` | Color, gradient or image behind the subject | 0.214362 |
| `POST /v1/images/blur-background` | Sharp subject, blurred background | 0.107181 |
| `POST /v1/images/add-shadow` | Shadow under the subject | 0.107181 |

**Authentication:** `Authorization: Bearer YOUR_API_KEY`. The charge is taken before processing and refunded
if processing fails. Processing can run on servers in the United States.

## Remove Background

```
POST /v1/images/remove-background
```

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `image_url` | string | required | Public image URL |

The result is a transparent PNG.

::: code-group

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/images/remove-background" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/photo.jpg"}'
```

```python [Python]
import os
import httpx

res = httpx.post(
    "https://apis.fotohub.app/v1/images/remove-background",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    json={"image_url": "https://example.com/photo.jpg"},
    timeout=120,
)
res.raise_for_status()
print(res.json()["output_url"])
```

```typescript [TypeScript]
const res = await fetch("https://apis.fotohub.app/v1/images/remove-background", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ image_url: "https://example.com/photo.jpg" }),
});
const data = await res.json();
console.log(data.output_url);
```

:::

```json
{
  "output_url": "https://s1.fotohub.app/storage/v1/object/public/photos/...",
  "cost_usd": 0.107181,
  "currency": "USD",
  "billing": { "method": "wallet", "cost_usd": 0.107181, "balance_usd": 49.89, "currency": "USD" },
  "size_bytes": 1548290,
  "processing_time_ms": 2340
}
```

Every route on this page returns `cost_usd`, `currency`, `billing` and `processing_time_ms` in the same shape.

## Remove Background (Advanced)

```
POST /v1/images/remove-background/advanced
```

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `image_url` | string | required | Public image URL |
| `points` | array | center of the image | Click hints |
| `feather` | integer | `2` | Edge softening, 0-20 px |
| `smooth` | integer | `0` | Smoothing passes, 0-10 |
| `shift_edge` | integer | `0` | -10 (inward) to 10 (outward) |
| `decontaminate` | boolean | `false` | Remove background color spill at the edges |

### Points Array Format

`x` and `y` run from 0 to 1 from the top left. `label` is `1` for the subject and `0` for the background.

```bash
curl -X POST "https://apis.fotohub.app/v1/images/remove-background/advanced" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "image_url": "https://example.com/group-photo.jpg",
    "points": [{"x": 0.3, "y": 0.5, "label": 1}, {"x": 0.5, "y": 0.05, "label": 0}],
    "feather": 3,
    "shift_edge": -1
  }'
```

The response adds `output_url`, `size_bytes` and `parameters` (`points_used`, `feather`, `smooth`,
`shift_edge`, `decontaminate`).

## Replace Background

```
POST /v1/images/replace-background
```

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `image_url` | string | required | Public image URL |
| `background` | string | required | New background |
| `background_type` | string | `auto` | `color`, `gradient`, `image` or `auto` |
| `feather` | integer | `2` | 0-20 px |
| `output_format` | string | `png` | `png`, `jpeg`, `webp` |

### Background Types

| Type | Example `background` |
|------|----------------------|
| `color` | `#f5f5f5` |
| `gradient` | `linear-gradient(180deg, #667eea, #764ba2)` |
| `image` | `https://example.com/office.jpg` |

Backgrounds generated from a text prompt are not available on this route: they answer `501` and are not
charged. For that, use [`POST /v1/images/instruct-edit`](/api/image-editing#instruction-edit-extend-and-variations).

```bash
curl -X POST "https://apis.fotohub.app/v1/images/replace-background" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/product.jpg", "background": "#ffffff", "output_format": "jpeg"}'
```

The response holds `output_url` (the composite), `transparent_url` (the cut-out) and `background_type`.

## Blur Background

```
POST /v1/images/blur-background
```

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `image_url` | string | required | Public image URL |
| `blur_radius` | integer | `15` | 1-50 |
| `feather` | integer | `2` | 0-20 px |
| `output_format` | string | `jpeg` | `jpeg`, `png`, `webp` |

```bash
curl -X POST "https://apis.fotohub.app/v1/images/blur-background" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/street.jpg", "blur_radius": 20}'
```

The response holds `output_url` and `blur_radius`.

## Add Shadow

```
POST /v1/images/add-shadow
```

Best with a picture that already has a clear subject, such as a transparent PNG of a product.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `image_url` | string | required | Public image URL |
| `shadow_type` | string | `natural` | `natural`, `drop`, `contact` |
| `shadow_opacity` | number | `0.5` | 0.0-1.0 |
| `shadow_blur` | integer | `10` | 0-50 |
| `shadow_offset_y` | integer | `10` | Shadow distance, -50 to 50 |
| `output_format` | string | `png` | `jpeg` flattens onto white |

```bash
curl -X POST "https://apis.fotohub.app/v1/images/add-shadow" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/product.png", "shadow_type": "contact", "shadow_opacity": 0.4}'
```

The response holds `output_url` and `shadow_type`.

## Pricing

Prices per image are in the table at the top and in [`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing),
which is the figure that counts.

## Rate Limits

Limits apply per API key; see [Rate Limits](/api/rate-limits).

## Error Responses

| Status | When | Charged? |
|--------|------|----------|
| 400 | Invalid URL or `background_type` | No |
| 401 | Missing or invalid key | No |
| 402 | The wallet cannot cover the price | No |
| 422 | A value out of range | No |
| 429 | Rate limit | No |
| 501 | Prompt background requested | No |
| 502 / 503 / 504 | Processing failed or timed out | Refunded |

### 402 — Insufficient Funds

Nothing runs and nothing is charged. Top up the wallet in the dashboard and retry.
