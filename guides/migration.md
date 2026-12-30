# Migration Guide

Switching to FOTOhub from another AI provider? This guide maps your existing code to FOTOhub equivalents.

## From OpenAI (DALL-E / GPT)

### Image Generation

::: code-group

```python [OpenAI (before)]
from openai import OpenAI
client = OpenAI(api_key="sk-...")

response = client.images.generate(
    model="dall-e-3",
    prompt="A sunset over mountains",
    size="1024x1024",
    n=1
)
url = response.data[0].url
```

```python [FOTOhub (after)]
from fotohub import FotoHub
client = FotoHub(api_key="fh_live_...")

result = client.generate_image(
    prompt="A sunset over mountains",
    model="seedream-5-0-260128",  # Better quality, lower cost
    aspect_ratio="1:1"
)
image = result["images"][0]
url = image if isinstance(image, str) else image["url"]
```

:::

### Chat Completions

FOTOhub is **OpenAI-compatible** in message format, streaming and tool calling.

::: code-group

```python [OpenAI (before)]
from openai import OpenAI
client = OpenAI(api_key="sk-...")

response = client.chat.completions.create(
    model="gpt-5.6-luna",
    messages=[{"role": "user", "content": "Hello!"}],
)
print(response.choices[0].message.content)
```

```python [FOTOhub (after)]
from fotohub import FotoHub
client = FotoHub(api_key="fh_live_...")

# Same message format. chat() returns a plain dict -- index it.
response = client.chat(
    messages=[{"role": "user", "content": "Hello!"}],
    model="gpt-5.6-luna",  # other ids: see Chat & LLM Models
)
print(response["choices"][0]["message"]["content"])
print(response["cost_usd"])
```

:::

::: tip Streaming and tools carry over
`/v1/ai/chat/completions` supports `stream=True` (OpenAI `chat.completion.chunk` events, a final usage chunk, then `[DONE]`) and `tools` / `tool_choice`, so an OpenAI-style `for chunk in stream:` loop works unchanged.

The model list is narrower than the OpenAI catalogue: `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna`, `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`, `gpt-5.4` and `gpt-5.4-mini`. An ID outside that list returns `400` with `model_not_available`, except `gpt-4o`, which is redirected: it is served and billed as `gpt-5.4`. See the [Streaming Guide](/guides/streaming).
:::

## From Stability AI

::: code-group

```python [Stability (before)]
import requests

response = requests.post(
    "https://api.stability.ai/v2beta/stable-image/generate/core",
    headers={"authorization": f"Bearer sk-..."},
    files={"none": ''},
    data={"prompt": "A lighthouse at dusk", "output_format": "png"}
)
```

```python [FOTOhub (after)]
from fotohub import FotoHub
client = FotoHub(api_key="fh_live_...")

# Any FOTOhub image model
result = client.generate_image(
    prompt="A lighthouse at dusk",
    model="seedream-5-0-260128"  # or "flux-2-pro"
)
```

:::

### Background Removal

```python
import httpx

result = httpx.post(
    "https://apis.fotohub.app/v1/images/remove-background",
    headers={"Authorization": "Bearer fh_live_..."},
    json={"image_url": "https://example.com/product.jpg"},
    timeout=120,
).json()
print(result["output_url"])
```

## From Replicate

::: code-group

```python [Replicate (before)]
import replicate

output = replicate.run(
    "black-forest-labs/flux-pro",
    input={"prompt": "A cat in space", "steps": 25}
)
```

```python [FOTOhub (after)]
from fotohub import FotoHub
client = FotoHub(api_key="fh_live_...")

result = client.generate_image(
    prompt="A cat in space",
    model="flux-2-pro"
)
# FLUX family, billed from the same wallet
```

:::

## From ElevenLabs (TTS)

```python
from fotohub import FotoHub

client = FotoHub(api_key="fh_live_...")
result = client.generate_speech(
    text="Welcome to FOTOhub!",
    model="grok",
    language="en",
)
print(result["audio_url"])
```

Voice ids are not shared between providers; pick one from [Music and Audio](/api/music-audio).

## Key Differences

| Feature | Single-model providers | FOTOhub |
|---------|----------------|---------|
| Billing | Per-provider accounts | One prepaid USD wallet |
| Models | One SDK per provider | Many providers, one SDK (`GET /v1/models`) |
| Failover | Manual | Manual: pick another model id and retry |
| Rate limits | Per provider | Per key, endpoint and tier |
| Video polling | Custom | `generate_seedance()` waits for the result |
| Model selection | You decide | You decide, or ask `POST /v1/ai/gabriel` |

::: warning There is no automatic failover
A failed generation is not retried on a different model. Build the fallback into your client if you
need it. Gabriel returns a recommendation; it does not run the generation.
:::

## Migration Checklist

- [ ] Create FOTOhub account at [fotohub.app](https://fotohub.app)
- [ ] Generate an API key in Console → Keys and top up the wallet
- [ ] Install SDK: `pip install fotohub` or `npm install fotohub`
- [ ] Replace provider-specific API calls with FOTOhub equivalents
- [ ] Handle async jobs: video, try-on and some image, music and 3D models answer `202` with a `job_id` to poll
- [ ] Configure spending limits in Console → Billing
- [ ] Rehearse on the cheapest model in each category — there is no sandbox or mock mode, every call spends real wallet balance
