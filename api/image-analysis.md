# Image Analysis

Extract structured information from images using AI-powered analysis. Detect objects, faces, text (OCR), dominant colors, content safety (NSFW), and semantic labels. Also includes a prompt enhancement endpoint to improve generation prompts using AI.

| | |
|---|---|
| **Features** | labels, objects, faces, nsfw, ocr, colors, landmarks, logos |
| **Cost** | $0.003 per analysis, from your USD wallet |

---

## Analyze Image

### Endpoint

```
POST /v1/ai/analyze/image
```

**Authentication:** API Key (Bearer token)  
**Billing:** $0.003 per request, however many features you select

### Request Body Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `image_url` | string | Yes | | Public `https` URL of the image (JPEG, PNG, WebP, GIF first frame) |
| `features` | string[] | No | `["labels", "objects"]` | `labels`, `objects`, `faces`, `nsfw`, `ocr`, `colors`, `landmarks`, `logos`. `text` means `ocr`, `safe_search` means `nsfw`. An unknown name is a `400` |
| `language` | string | No | `"en"` | Language hint for OCR |
| `max_labels` | integer | No | `50` | Maximum number of labels (1-50) |
| `min_confidence` | number | No | `0` | Threshold 0.0-1.0 for `labels`, `objects`, `faces` |

---

## Response Format

The response includes only the features you requested. Each feature returns its
results under a dedicated key in the response object.

::: warning Confidence scores and bounding boxes
Not every annotation carries a numeric confidence. Face detection and content
safety return **likelihood buckets** (`VERY_UNLIKELY` … `VERY_LIKELY`), not
floats, and OCR blocks carry no per-block confidence at all. Bounding boxes come
back in two coordinate systems, so always read `bounding_box.units`: `"pixels"`
for faces and OCR, `"normalized"` (0-1 fractions of width and height) for
objects.
:::

### Full Analysis Response (All Features)

```json
{
  "cost_usd": 0.003,
  "currency": "USD",
  "billing": { "method": "wallet", "cost_usd": 0.003, "balance_usd": 49.997, "currency": "USD" },
  "image_url": "https://s1.fotohub.app/storage/v1/object/public/uploads/photo.jpg",
  "features_analyzed": ["labels", "faces", "nsfw", "ocr", "colors", "objects"],
  "auto_tags": ["outdoor", "mountain", "landscape", "person", "backpack"],
  "labels": [
    { "name": "outdoor", "confidence": 0.98 },
    { "name": "mountain", "confidence": 0.95 },
    { "name": "landscape", "confidence": 0.94 },
    { "name": "nature", "confidence": 0.92 },
    { "name": "sky", "confidence": 0.91 }
  ],
  "faces": [
    {
      "bounding_box": { "x": 120, "y": 80, "width": 150, "height": 180, "units": "pixels" },
      "confidence": 0.97,
      "likelihood": {
        "joy": "VERY_LIKELY",
        "sorrow": "VERY_UNLIKELY",
        "anger": "VERY_UNLIKELY",
        "surprise": "UNLIKELY",
        "headwear": "VERY_UNLIKELY",
        "blurred": "VERY_UNLIKELY"
      }
    }
  ],
  "nsfw": {
    "is_safe": true,
    "likelihood": {
      "adult": "VERY_UNLIKELY",
      "violence": "VERY_UNLIKELY",
      "racy": "UNLIKELY",
      "medical": "VERY_UNLIKELY",
      "spoof": "VERY_UNLIKELY"
    }
  },
  "ocr": {
    "text": "Welcome to\nMountain View Lodge\nEst. 2019",
    "blocks": [
      { "text": "Welcome", "bounding_box": { "x": 50, "y": 20, "width": 110, "height": 30, "units": "pixels" } },
      { "text": "to", "bounding_box": { "x": 168, "y": 22, "width": 30, "height": 28, "units": "pixels" } }
    ]
  },
  "colors": {
    "dominant": [
      { "hex": "#2d5a8e", "score": 0.41, "percentage": 35.2 },
      { "hex": "#f4a460", "score": 0.22, "percentage": 22.8 },
      { "hex": "#228b22", "score": 0.18, "percentage": 18.5 }
    ]
  },
  "objects": [
    {
      "name": "person",
      "confidence": 0.96,
      "bounding_box": { "x": 0.09, "y": 0.07, "width": 0.19, "height": 0.52, "units": "normalized" }
    },
    {
      "name": "backpack",
      "confidence": 0.89,
      "bounding_box": { "x": 0.13, "y": 0.15, "width": 0.07, "height": 0.13, "units": "normalized" }
    }
  ]
}
```

`auto_tags` is a flat, deduplicated, lower-cased union of the labels, objects,
landmarks and logos that were detected — the shortcut when all you want is a tag
list to index.


## Feature Details

Requesting a feature that was not detected in the image returns an empty array
for it (`"faces": []`), not a missing key.

### labels — Semantic Labels

High-level semantic labels describing image content: scenes, activities, objects
and styles. Useful for auto-tagging, categorisation and search indexing.

- **Returns:** array of `{ name, confidence }`, confidence descending, names lower-cased.
- **Control:** `max_labels` (1-50) trims the list, `min_confidence` filters it.

### faces — Face Detection

Detects faces and returns a detection confidence plus expression likelihoods.
**Age, gender and accessory attributes are not returned.**

- **Returns:** array of `{ bounding_box, confidence, likelihood }`.
- **Likelihood keys:** `joy`, `sorrow`, `anger`, `surprise`, `headwear`, `blurred`, each one of `VERY_UNLIKELY`, `UNLIKELY`, `POSSIBLE`, `LIKELY`, `VERY_LIKELY`.
- **Note:** no identification or recognition is performed and no face templates are created. Under the EU AI Act the expression estimate is an emotion-recognition feature, so inform the people in your images that you use it.

### nsfw — Content Safety

Evaluates the image for unsafe content. Also accepted as `safe_search`.

- **Returns:** `{ is_safe, likelihood }` where `likelihood` covers `adult`, `violence`, `racy`, `medical` and `spoof`.
- **Threshold:** `is_safe` is `false` when any of `adult`, `violence` or `racy` is `LIKELY` or `VERY_LIKELY`. For a stricter or looser policy, read `likelihood` yourself instead of trusting the flag.
- **Use case:** upload moderation, generated-content filtering, policy enforcement.

### ocr — Text Extraction

Extracts visible text. Also accepted as `text`.

- **Returns:** `{ text, blocks }` — the full concatenated string plus one entry per detected word with its pixel bounding box. Blocks carry no confidence score.
- **Languages:** auto-detected. Pass `language` to hint the expected script when detection struggles.

### colors — Color Palette

Extracts the dominant colour palette.

- **Returns:** `{ dominant: [{ hex, score, percentage }] }`. `percentage` is the share of pixels; `score` is the provider's own relevance weighting.
- **Not returned:** human-readable colour names, `palette_type`, `brightness`.

### objects — Object Detection

Detects and localises individual objects.

- **Returns:** array of `{ name, confidence, bounding_box }` with **normalized** coordinates (0-1 fractions), not pixels. Multiply by the image width/height to crop.
- **Filtering:** `min_confidence` applies here too.

### landmarks / logos

Two extra features not covered by the six above: `landmarks` returns recognised
places and `logos` returns recognised brand marks, both as
`{ name, confidence }`. They are included in `auto_tags` when requested.


## Code Examples

### Full Image Analysis

::: code-group

```python [Python]
import requests

response = requests.post(
    "https://apis.fotohub.app/v1/ai/analyze/image",
    headers={
        "Authorization": "Bearer YOUR_API_KEY",
        "Content-Type": "application/json"
    },
    json={
        "image_url": "https://s1.fotohub.app/storage/v1/object/public/uploads/photo.jpg",
        "features": ["labels", "faces", "nsfw", "ocr", "colors", "objects"],
        "language": "en",
        "max_labels": 10,
        "min_confidence": 0.5
    }
)

data = response.json()
print(f"USD charged: {data['cost_usd']}")

# Access labels
for label in data["labels"]:
    print(f"  {label['name']}: {label['confidence']:.2f}")

# Check content safety
if data["nsfw"]["is_safe"]:
    print("Content is safe")
else:
    print("Content flagged - review required")

# Extract text
if data.get("ocr"):
    print(f"Extracted text: {data['ocr']['text']}")

# Get dominant colors
for color in data["colors"]["dominant"]:
    print(f"  {color['hex']}: {color['percentage']}%")
```

```typescript [TypeScript]
const response = await fetch("https://apis.fotohub.app/v1/ai/analyze/image", {
  method: "POST",
  headers: {
    "Authorization": "Bearer YOUR_API_KEY",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    image_url: "https://s1.fotohub.app/storage/v1/object/public/uploads/photo.jpg",
    features: ["labels", "faces", "nsfw", "ocr", "colors", "objects"],
    language: "en",
    max_labels: 10,
    min_confidence: 0.5
  })
});

const data = await response.json();
console.log(`USD charged: ${data.cost_usd}`);

// Access labels
for (const label of data.labels) {
  console.log(`  ${label.name}: ${label.confidence.toFixed(2)}`);
}

// Check content safety
if (data.nsfw.is_safe) {
  console.log("Content is safe");
} else {
  console.log("Content flagged - review required");
}

// Extract text via OCR
if (data.ocr) {
  console.log(`Extracted text: ${data.ocr.text}`);
}

// Get dominant colors
for (const color of data.colors.dominant) {
  console.log(`  ${color.hex}: ${color.percentage}%`);
}
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/analyze/image" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "image_url": "https://s1.fotohub.app/storage/v1/object/public/uploads/photo.jpg",
    "features": ["labels", "faces", "nsfw", "ocr", "colors", "objects"],
    "language": "en",
    "max_labels": 10,
    "min_confidence": 0.5
  }'
```

:::

### Content Moderation (NSFW Check Only)

::: code-group

```python [Python]
import requests

def check_content_safety(image_url: str) -> bool:
    """Check if an image is safe for display."""
    response = requests.post(
        "https://apis.fotohub.app/v1/ai/analyze/image",
        headers={
            "Authorization": "Bearer YOUR_API_KEY",
            "Content-Type": "application/json"
        },
        json={
            "image_url": image_url,
            "features": ["nsfw"]
        }
    )
    data = response.json()
    return data["nsfw"]["is_safe"]

# Usage in upload pipeline
uploaded_url = "https://s1.fotohub.app/storage/v1/object/public/uploads/user-photo.jpg"
if check_content_safety(uploaded_url):
    print("Image approved for publishing")
else:
    print("Image rejected - content policy violation")
```

```typescript [TypeScript]
async function checkContentSafety(imageUrl: string): Promise<boolean> {
  const response = await fetch("https://apis.fotohub.app/v1/ai/analyze/image", {
    method: "POST",
    headers: {
      "Authorization": "Bearer YOUR_API_KEY",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      image_url: imageUrl,
      features: ["nsfw"]
    })
  });
  const data = await response.json();
  return data.nsfw.is_safe;
}

// Usage in upload pipeline
const uploadedUrl = "https://s1.fotohub.app/storage/v1/object/public/uploads/user-photo.jpg";
const isSafe = await checkContentSafety(uploadedUrl);
console.log(isSafe ? "Image approved" : "Image rejected");
```

```bash [cURL]
# Quick NSFW check - minimal request
curl -X POST "https://apis.fotohub.app/v1/ai/analyze/image" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "image_url": "https://example.com/user-upload.jpg",
    "features": ["nsfw"]
  }'
```

:::

### OCR — Document Text Extraction

::: code-group

```python [Python]
import requests

response = requests.post(
    "https://apis.fotohub.app/v1/ai/analyze/image",
    headers={
        "Authorization": "Bearer YOUR_API_KEY",
        "Content-Type": "application/json"
    },
    json={
        "image_url": "https://example.com/receipt.jpg",
        "features": ["ocr"]
    }
)

data = response.json()

# Get full text
full_text = data["ocr"]["text"]
print(f"Full text:\n{full_text}")

# Get individual text blocks with positions
for block in data["ocr"]["blocks"]:
    box = block["bounding_box"]
    print(f"'{block['text']}' at ({box['x']}, {box['y']}) [{box['units']}]")
```

```typescript [TypeScript]
const response = await fetch("https://apis.fotohub.app/v1/ai/analyze/image", {
  method: "POST",
  headers: {
    "Authorization": "Bearer YOUR_API_KEY",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    image_url: "https://example.com/receipt.jpg",
    features: ["ocr"]
  })
});

const data = await response.json();

// Get full text
console.log("Full text:", data.ocr.text);

// Get individual text blocks with positions
for (const block of data.ocr.blocks) {
  const box = block.bounding_box;
  console.log(`'${block.text}' at (${box.x}, ${box.y}) [${box.units}]`);
}
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/analyze/image" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "image_url": "https://example.com/receipt.jpg",
    "features": ["ocr"]
  }'
```

:::

---

## Prompt Enhancement

Turn a short image prompt into a detailed one.

### Endpoint

```
POST /v1/ai/enhance-prompt
```

**Billing:** $0.0025 per request

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `prompt` | string | required | The prompt to expand |
| `style` | string | `photographic` | A style direction such as `cinematic` or `artistic` |

### Response

```json
{
  "cost_usd": 0.0025,
  "currency": "USD",
  "billing": { "method": "wallet", "cost_usd": 0.0025, "balance_usd": 49.99, "currency": "USD" },
  "enhanced_prompt": "A tabby cat on a terracotta roof at golden hour, warm side light, shallow depth of field"
}
```

### Code Examples

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

enhanced = client.enhance_prompt("a cat on a roof", style="cinematic")
image = client.generate_image(prompt=enhanced, model="seedream-5-0-260128")
print(image["images"][0]["url"])
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/enhance-prompt" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "a cat on a roof", "style": "cinematic"}'
```

:::

---

## Error Responses

Errors come back in the standard API shape — a `detail` string. See
[Error Handling](/api/errors) for the full contract.

### 400 — Missing or Invalid Input

Either `image_url` was absent, or one or more values in `features` is not a
recognised feature name. Nothing is charged: validation runs before billing.

```json
{ "detail": "Unknown features: sentiment. Supported: colors, faces, labels, landmarks, logos, nsfw, objects, ocr, safe_search, text" }
```

### 402 — Insufficient Funds

The wallet cannot cover the charge. Nothing runs.

### 424 — Analysis Failed

The image could not be analysed — most often because `image_url` is not
publicly reachable or is not a supported image type.
The charge is refunded automatically.


### 429 — Rate Limit Exceeded

Image analysis falls under the default limit of 60 requests per minute (also
capped by your key's own `rate_limit_per_minute`). The `Retry-After` header says
when to retry. The rate-limiter body uses `error`, not `detail`:

```json
{ "error": "Rate limit exceeded. Please try again later." }
```

---

## Use Cases

### Accessibility

Use the `labels` and `ocr` features to generate alt text for images automatically. Combine semantic labels with extracted text to create meaningful descriptions for screen readers.

### Content Moderation

Deploy the `nsfw` feature in your upload pipeline to automatically flag or reject content that violates your platform policies. Read `nsfw.likelihood` rather than the `is_safe` flag when you need a stricter policy than "LIKELY or worse on adult, violence or racy".

### Data Extraction

Use `ocr` to digitize documents, receipts, business cards, and signage. The block-level bounding boxes allow you to reconstruct document layout and extract structured data from forms.

### Design Automation

Use the `colors` feature to extract palettes from reference images, then apply them to templates, themes, or brand assets. Each entry gives a hex value and the share of pixels it covers, so you can weight a generated theme by prominence.

### Search and Discovery

Combine `labels` and `objects` to build rich search indexes. Auto-tag uploaded content for faceted search, recommendation engines, and content similarity matching.

### Face-Aware Cropping

Use the `faces` feature to detect face positions before cropping or resizing images, ensuring faces are never cut off in thumbnails or responsive layouts. Face boxes are in pixels (`units: "pixels"`), so they can be applied to the source image directly.

---

## Pricing

| Operation | USD |
|-----------|----:|
| Image analysis (any combination of features) | 0.003 |
| Prompt enhancement | 0.0025 |

::: tip Batch Analysis
For analysing multiple images, send them as separate parallel requests rather than sequentially — but stay under 60 requests per minute, or the 61st gets a `429`. There is no idempotency-key support on this endpoint, so a blind retry of a request that already succeeded is charged again; retry only on `4xx`/`5xx`, where a failed analysis is refunded automatically.
:::
