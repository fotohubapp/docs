# FOTOhub vs Other Providers

What you get when you use FOTOhub in place of several single-purpose AI accounts. Check other
providers' features and prices on their own pages; they change too often to repeat here.

## What one FOTOhub key covers

| Area | Endpoints |
|------|-----------|
| Images | [Generation](/api/image-generation), editing, background removal |
| Video | [Generation](/api/video-generation) and processing |
| Audio | [Music, speech and transcription](/api/music-audio) |
| 3D | Image-to-3D and text-to-3D |
| Chat | [OpenAI-style chat completions](/api/chat-llm), with streaming and tool calling |

All of it is paid from one prepaid USD wallet, with one API key and one bill. There is no free
sandbox: every successful call is charged.

## Prices

The live price list is `GET https://apis.fotohub.app/v1/pricing`, and the model list is
`GET https://apis.fotohub.app/v1/models`. Some examples:

| Operation | Model | Price |
|-----------|-------|-------|
| One image | `seedream-5-0-260128` | $0.0315 |
| One image | `flux-2-pro` | $0.03 (1K) to $0.255 (4K) |
| 5 s video, 720p | `seedance-2-0-mini` | about $0.38 |
| 1,000 input / output tokens | `gpt-5.6-terra` | $0.002 / $0.012 |

## Why Choose FOTOhub

### 1. One Integration, All Models

```python
from fotohub import FotoHub

client = FotoHub(api_key="fh_live_...")
```

### 2. You choose the fallback

A failed generation is not retried on another model automatically. Switching is one string, so
you can write your own fallback list:

```python
from fotohub import FotoHub, ServerError

client = FotoHub(api_key="fh_live_...")

for model in ["seedream-5-0-260128", "flux-2-pro"]:
    try:
        result = client.generate_image("A lighthouse at dusk", model=model)
        break
    except ServerError:
        continue
```

### 3. Where processing runs {#_3-eu-data-storage}

Do not assume your data stays in the EU. Some processing runs outside it, including image and video
analysis tools (segmentation, matting, background removal, inpainting, depth, OCR, face detection,
tracking, object removal) and textured 3D on servers in the United States, and third-party models in
the regions their providers operate.

### 4. Gabriel

[Gabriel](/api/gabriel-ai) recommends a model and can rewrite your prompt. It returns a
recommendation; it does not run the generation.

### 5. Predictable Pricing

A prepaid wallet cannot be overspent: a call that the balance does not cover is refused with `402`
and nothing is charged.

## Migration is Easy

See the [Migration Guide](/guides/migration).
