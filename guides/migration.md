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
url = result["images"][0]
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
    model="gpt-5.6-luna",  # or "gpt-5.6-terra", "gpt-5.6-sol", "gpt-5.4", "gpt-5.4-mini"
)
print(response["choices"][0]["message"]["content"])
print(response["credits_used"])
```

:::

::: tip Streaming and tools carry over
`/v1/ai/chat/completions` supports `stream=True` (OpenAI `chat.completion.chunk` events, a final usage chunk, then `[DONE]`) and `tools` / `tool_choice`, so an OpenAI-style `for chunk in stream:` loop works unchanged.

The model list is narrower than the OpenAI catalogue: `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`, `gpt-5.4` and `gpt-5.4-mini`. An ID outside that list returns `400` with `model_not_available`, except `gpt-4o`, which is redirected: it is served and billed as `gpt-5.4`. See the [Streaming Guide](/guides/streaming).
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

# Stability tools available natively + 20+ other image models
result = client.generate_image(
    prompt="A lighthouse at dusk",
    model="seedream-5-0-260128"  # or "flux-2-pro"
)
```

:::

### Background Removal

```python
# Stability API → FOTOhub (same underlying model, lower price)
result = client.stability_remove_background(image_base64)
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
# Same FLUX model, unified billing, no cold starts
```

:::

## From ElevenLabs (TTS)

```python
# FOTOhub wraps multiple TTS providers under one interface
result = client.generate_speech(
    text="Welcome to FOTOhub!",
    model="google",       # or "elevenlabs"
    voice_id="alloy",
    language="en"
)
print(result["audio_url"])
```

## Key Differences

| Feature | Other Providers | FOTOhub |
|---------|----------------|---------|
| Billing | Per-provider accounts | Single wallet, credits or tokens |
| Models | 1 provider = 1 SDK | 100+ models across 10+ providers, 1 SDK |
| Failover | Manual | Manual — pick another model ID and retry |
| Rate limits | Per-model | Tier-based, shared across all |
| Video polling | Custom implementation | Built-in `wait_for_video()` |
| Model selection | You decide | You decide, or ask `POST /v1/ai/gabriel` for a recommendation |

::: warning There is no automatic failover
Earlier revisions of this table promised an automatic model chain. The public API
does not retry a failed generation against a different model — a provider outage
surfaces as an error on that request. Build retry/fallback into your own client
if you need it.

Gabriel returns a routing *decision* (which model to use); it does not run the
generation. See [Cost Optimization](/guides/cost-optimization) for the real
request shape.
:::

## Migration Checklist

- [ ] Create FOTOhub account at [fotohub.app](https://fotohub.app)
- [ ] Generate an API key in Console → Keys
- [ ] Install SDK: `pip install fotohub` or `npm install fotohub`
- [ ] Replace provider-specific API calls with FOTOhub equivalents
- [ ] Set up webhooks for the async operations — video and try-on. Image, 3D, chat, speech and music all return their result on the same request.
- [ ] Configure spending limits in Console → Billing
- [ ] Rehearse on the cheapest model in each category — there is no sandbox or mock mode, every call spends real wallet balance
