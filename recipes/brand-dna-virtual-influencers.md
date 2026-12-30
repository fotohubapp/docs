# Brand DNA & Virtual Influencer Pipeline

Keep a brand's colours and voice, and one recurring face, across your campaign images, with an API key.

## Architectural Workflow

```mermaid
flowchart LR
    A[Brand kit: /v1/brand] --> B[Prompt with colours and voice]
    C[Reference photos of the face] --> D[Generate: image_urls or /v1/characters]
    B --> D
    D --> E[You review the images]
```

Extracting brand DNA from files, compliance scoring and the brand face tools run only in the web app: `/brand/v1/*` does not accept API keys.

## 1. Save the brand kit

```python
import os
import requests

API = "https://apis.fotohub.app"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

res = requests.post(f"{API}/v1/brand/brands", headers=HEADERS, json={
    "name": "Acme",
    "primary_color": "#0F172A",
    "accent_color": "#F59E0B",
    "brand_voice": "Warm, direct, outdoorsy.",
})
res.raise_for_status()
print(res.json()["id"])
```

All fields are in the [Brand Engine reference](/api/brand-engine).

## 2. Generate with a recurring face

Pass up to two reference images of the same person in `image_urls`. This works with `seedream-5-0-260128` and the other models that accept references. Use only faces you have the right to use.

```python
import os
import requests

API = "https://apis.fotohub.app"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

kit = requests.get(f"{API}/v1/brand/brands/YOUR_BRAND_ID", headers=HEADERS).json()
references = ["https://example.com/ambassador-front.jpg", "https://example.com/ambassador-side.jpg"]

for scene in ["drinking coffee at a mountain hut", "walking a city street in the morning"]:
    res = requests.post(f"{API}/v1/ai/generate/image", headers=HEADERS, json={
        "model": "seedream-5-0-260128",
        "prompt": f"The same person as in the references, {scene}. "
                  f"Accent colour {kit.get('accent_color')}. Mood: {kit.get('brand_voice')}",
        "image_urls": references,
        "aspect_ratio": "3:4",
    })
    res.raise_for_status()
    print(res.json()["images"][0])
```

Each delivered image is billed. A model does not guarantee the same face, so review the results.

## 3. Identity checks with Character Studio

[Character Studio](/api/characters) keeps a character from your photos, scores each generated image against them, and needs a consent declaration for photos of a real person. It is rolled out in stages: until it is enabled for your account, its routes answer `403 feature_disabled`.

## 4. Publish

Schedule the approved images with the [social publisher recipe](/recipes/social-auto-publisher).
