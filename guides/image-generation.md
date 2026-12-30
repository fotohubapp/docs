# Guide: Image Generation with the SDK

Generate images from text prompts with the FOTOhub SDKs or plain HTTP.

::: info Getting Started
The models in the first examples answer on the same request. Some models are asynchronous: see
[Asynchronous models](#asynchronous-models). For large batches see the
[Batch Processing Guide](/guides/batch-processing).
:::

## Prerequisites

- API key from [fotohub.app/settings/api](https://fotohub.app/settings/api) and a funded wallet
- Python: `pip install fotohub`, or TypeScript: `npm install fotohub`

---

## Basic Generation

::: code-group
```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

result = client.generate_image(
    prompt="A serene Japanese garden with cherry blossoms, golden hour lighting",
    model="seedream-5-0-260128",
)

print(result["images"][0]["url"])
```
```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const result = await client.generateImage({
  prompt: "A serene Japanese garden with cherry blossoms, golden hour lighting",
  model: "seedream-5-0-260128",
});

// The 1.10.0 types say string[]; the API returns objects with a `url`.
const image = result.images[0] as unknown as { url: string };
console.log(image.url);
```
```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "A serene Japanese garden with cherry blossoms", "model": "seedream-5-0-260128"}'
```
:::

---

## Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `prompt` | string | required | Text description of the image |
| `model` | string | `seedream-5-0-260128` in the SDKs | Model ID |
| `aspect_ratio` | string | `1:1` | `1:1`, `16:9`, `9:16`, `4:3`, `3:4` |
| `image_size` | string | | `1K` to `4K`; sets the price on size-priced models |
| `num_images` | int | 1 | 1 to 8 |
| `negative_prompt` | string | | What to avoid, where the model supports it |
| `seed` | int | random | Repeatable results, where the model supports it |

Full list: [Image Generation API](/api/image-generation#request-parameters).

---

## Choose a Model

| Model | Best for | USD per image |
|-------|----------|--------------:|
| `seedream-5-0-260128` | General purpose | 0.0315 |
| `grok-imagine-image` | Low-cost drafts | 0.02 |
| `flux-2-pro` | Photorealism | 0.03 (1K) to 0.255 (4K) |
| `dola-seedream-5-5-261028` | Reference images | from 0.02 |
| `gpt-image-2.5-flare` | Text inside images | 0.015644 to 0.067124 by `quality` |
| `nano-banana-4.0` | Editing with many references (asynchronous) | from 0.050405 |

All models and prices: [Models](/api/models#image-generation-models).

---

## Prompt Engineering

A useful prompt names the subject, the setting, the light and the style:

```
[subject] + [setting] + [lighting] + [style or lens]
```

For example: `A ceramic mug on an oak table, morning window light, product photography, 85mm`.
Say what you want to see, and put text that must appear in the image in quotes.

---

## Style Consistency Across Images

Keep a fixed style prefix and a fixed seed, and change only the subject:

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")
STYLE = "Flat vector illustration, soft pastel palette, thick outlines, "

for subject in ["a bicycle", "a coffee pot", "a lighthouse"]:
    result = client.generate_image(
        prompt=STYLE + subject, model="seedream-5-0-260128", seed=42
    )
    print(result["images"][0]["url"])
```

### Reference images

`seedream-5-0-260128` takes up to 2 reference images and `dola-seedream-5-5-261028` up to 10, in
`image_urls`. The SDK methods do not have this field, so send the request yourself:

```python
import os
import httpx

res = httpx.post(
    "https://apis.fotohub.app/v1/ai/generate/image",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    json={
        "model": "dola-seedream-5-5-261028",
        "prompt": "The same mug on a marble counter",
        "image_urls": ["https://example.com/mug.jpg"],
    },
    timeout=180,
)
print(res.json()["images"][0]["url"])
```

---

## Aspect Ratios and Resolution

Use `aspect_ratio` for the shape and `image_size` for the resolution tier. Draft at 1K, deliver at 2K or 4K:

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

result = client.generate_image(
    prompt="Mountain lake at dawn",
    model="flux-2-pro",
    aspect_ratio="16:9",
    image_size="2K",
)
```

---

## Batch Generation

Ask for several variations in one call. You pay per delivered image:

::: code-group
```python [Python]
result = client.generate_image(
    prompt="A futuristic city at night",
    model="seedream-5-0-260128",
    num_images=4,
)

for i, image in enumerate(result["images"]):
    print(f"Image {i + 1}: {image['url']}")
```
```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const result = await client.generateImage({
  prompt: "A futuristic city at night",
  model: "seedream-5-0-260128",
  num_images: 4,
});

for (const image of result.images as unknown as { url: string }[]) {
  console.log(image.url);
}
```
:::

---

## Asynchronous models

`ida-q-image-2` and the Nano Banana, Kling Image, Midjourney, Hunyuan and Vega models answer `202` with a
`job_id` and a `poll_url`, and the SDK returns that body as it is. Poll until `status` is no longer
`processing`:

```python
import os, time
import httpx
from fotohub import FotoHub

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])
job = client.generate_image(prompt="A studio photo of a ceramic mug", model="nano-banana-3.1")

headers = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}
while True:
    status = httpx.get(job["poll_url"], headers=headers, timeout=30).json()
    if status["status"] != "processing":
        break
    time.sleep(5)

print(status.get("images") or status.get("error"))  # images are URL strings here
```

See [Producer image models](/api/image-generation#producer-image-models) and [IDA Q](/api/ida-q).

---

## Download & Save

Result links expire, so save the file:

```python
from pathlib import Path
import httpx

result = client.generate_image(prompt="Mountain landscape", model="seedream-5-0-260128")
Path("output.png").write_bytes(httpx.get(result["images"][0]["url"]).content)
```

Or let FOTOhub write into your own storage: [Bucket delivery](/guides/bucket-delivery).

---

## Error Handling

::: code-group
```python [Python]
import time
from fotohub import FotoHub, ValidationError, InsufficientFundsError, RateLimitError

client = FotoHub(api_key="YOUR_API_KEY")

try:
    result = client.generate_image(prompt="test", model="seedream-5-0-260128")
except ValidationError as e:
    print(f"Invalid request: {e}")
except InsufficientFundsError:
    print("Top up your wallet at https://fotohub.app/console/wallet")
except RateLimitError as e:
    print(f"Rate limited, retry after {e.retry_after}s")
    time.sleep(e.retry_after or 60)
```
```typescript [TypeScript]
import { FotoHub, ValidationError, InsufficientCreditsError, RateLimitError } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

try {
  await client.generateImage({ prompt: "test", model: "seedream-5-0-260128" });
} catch (e) {
  if (e instanceof ValidationError) console.error(e.message);
  else if (e instanceof InsufficientCreditsError) console.error("Top up your wallet");
  else if (e instanceof RateLimitError) console.error(`Retry after ${e.retryAfter}s`);
  else throw e;
}
```
:::

See the [Error Handling Guide](/guides/error-handling).

## Related

- [Image Generation API](/api/image-generation)
- [Image Editing](/api/image-editing)
- [Models](/api/models)
