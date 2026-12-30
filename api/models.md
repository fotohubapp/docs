# Models Catalog

The models you can call on the FOTOhub API today, with their prices. The live list is
[`GET https://apis.fotohub.app/v1/models`](https://apis.fotohub.app/v1/models) (no key needed) and the live
price table is [`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing). If this page and those two disagree,
they win.

Switched-off models are not listed and answer `400` with code `model_not_available` and a list of
alternatives. Nothing is charged.

## List Models

### Endpoint

```
GET /v1/models
```

### Query Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `category` | string | `image`, `video`, `chat`, `music`, `audio` or `text` |
| `includeInactive` | boolean | Include inactive catalog rows (default `false`) |

### Response Format

The response is `{ "models": [...] }`. One row:

```json
{
  "id": "seedream-5-0-260128",
  "name": "SeedDream 5.0 Lite",
  "provider": "BytePlus",
  "category": "image",
  "pricing_type": "request",
  "request_price": 0.0315,
  "currency": "USD",
  "price_unit": "request",
  "request_price_per": "one request",
  "price_tiers_usd": { "1K": 0.0315, "2K": 0.0315, "4K": 0.0315 },
  "is_active": true,
  "metadata": { "resolutions": ["2K", "3K", "4K"] }
}
```

Rows also carry rate-limit and capability fields. Chat rows have `input_price_per_1k_tokens` and
`output_price_per_1k_tokens`, and `request_price` is `null`.

### Read `price_unit`, not `pricing_type`, to know what a price buys

`pricing_type` can say `request` on a video model whose `request_price` is **per second of output**.
Use `price_unit`:

| `price_unit` | `request_price` buys |
|--------------|----------------------|
| `request` | one request (chat rows use the token fields instead) |
| `image` | one image |
| `second` | one second of output |
| `minute` | one minute of audio |

### Code Example

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

for m in client.list_models(category="image"):
    print(m["id"], m["request_price"], m["price_unit"])
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });

const models = await client.listModels("image");
for (const m of models) console.log(m.id, m.request_price, m.price_unit);
```

```bash [cURL]
curl "https://apis.fotohub.app/v1/models?category=image"
```

:::

---

## Pricing Notes

Every price is **USD, charged against your prepaid wallet balance**. Subscription credits on
fotohub.app do not pay for API-key calls.

- **The meter varies**: per image, per second, per 1K or 1M tokens, per 1,000 characters, per minute or per
  request. Read `unit` in `/v1/pricing`.
- **Some image models are resolution-stepped** (`tiers_usd`). If you send no size, you are billed for the
  size the model renders: 1K on FLUX.2, 2K on the Seedream models except 5.0 Pro (1K), medium quality on
  GPT Image 2 (the 2K column). GPT Image 2.5 and 2.6 are priced by `quality`, which defaults to `high`.
- Amounts are held to 6 decimals.

---

## Producer models

Image, video, avatar, lip sync, motion control, music and sound-effect models from Google, Kling AI, MiniMax,
PixVerse, Hunyuan, Sand AI, Vega, Midjourney, Mureka and ElevenLabs. Send the ID below as `model`.
Prices are in the [pricing guide](/guides/pricing#producer-models). Image requests to these models are
asynchronous: see [Image Generation](/api/image-generation#producer-image-models).

<!-- producer-models:start -->
| Model ID | Name | Producer | Endpoint | Accepts |
|---|---|---|---|---|
| `nano-banana-4.0` | Nano Banana 4.0 | Google | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 14 reference images; `num_images` 1-4; transparent background |
| `nano-banana-3.6` | Nano Banana 3.6 | Google | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 14 reference images; `num_images` 1-4 |
| `nano-banana-3.1` | Nano Banana 3.1 | Google | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 14 reference images; `num_images` 1-4 |
| `nano-banana-3.1-lite` | Nano Banana 3.1 Lite | Google | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 14 reference images; `num_images` 1-4 |
| `nano-banana-3.0` | Nano Banana 3.0 | Google | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 14 reference images; `num_images` 1-4 |
| `nano-banana-2.5` | Nano Banana 2.5 | Google | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 3 reference images; `num_images` 1-4 |
| `veo-3.1` | Veo 3.1 | Google | `/v1/ai/generate/video` | 720p, 1080p; 4/6/8 s; last frame |
| `veo-3.1-fast` | Veo 3.1 Fast | Google | `/v1/ai/generate/video` | 720p, 1080p; 4/6/8 s; last frame |
| `veo-omni-1.2-flash` | Veo Omni 1.2 Flash | Google | `/v1/ai/generate/video` | 360p, 720p, 1080p; 3-15 s |
| `lyria-3` | Lyria 3 | Google | `/v1/ai/generate/music` | optional `lyrics`, `instrumental` |
| `lyria-3-pro` | Lyria 3 Pro | Google | `/v1/ai/generate/music` | optional `lyrics`, `instrumental` |
| `kling-image-4.0` | Kling Image 4.0 | Kling AI | `/v1/ai/generate/image` | sizes 2K, 4K; up to 10 reference images; `num_images` 1-9 |
| `kling-image-4.0-long` | Kling Image 4.0 Long | Kling AI | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 3 reference images |
| `kling-image-3.0` | Kling Image 3.0 | Kling AI | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 4 reference images; `num_images` 1-9 |
| `kling-image-3.0-omni` | Kling Image 3.0 Omni | Kling AI | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 10 reference images; `num_images` 1-9 |
| `kling-4.5-preview` | Kling 4.5 Preview | Kling AI | `/v1/ai/generate/video` | 480p, 720p, 1080p; 3-45 s; last frame; multi-shot |
| `kling-4.0` | Kling 4.0 | Kling AI | `/v1/ai/generate/video` | 720p, 1080p; 3-30 s; last frame; multi-shot |
| `kling-4.0-omni` | Kling 4.0 Omni | Kling AI | `/v1/ai/generate/video` | 720p, 1080p; 3-30 s; last frame; multi-shot |
| `kling-4.0-flash` | Kling 4.0 Flash | Kling AI | `/v1/ai/generate/video` | 720p, 1080p; 3-20 s; last frame; multi-shot |
| `kling-3.0` | Kling 3.0 | Kling AI | `/v1/ai/generate/video` | 720p, 1080p; 3-15 s; multi-shot |
| `kling-3.0-turbo` | Kling 3.0 Turbo | Kling AI | `/v1/ai/generate/video` | 720p, 1080p; 3-15 s |
| `kling-3.0-omni` | Kling 3.0 Omni | Kling AI | `/v1/ai/generate/video` | 720p, 1080p; 3-15 s; last frame; multi-shot |
| `kling-o1` | Kling O1 | Kling AI | `/v1/ai/generate/video` | 720p, 1080p; 3-15 s; last frame |
| `kling-avatar` | Kling Avatar | Kling AI | `/v1/ai/generate/video` | 1080p; 2-300 s |
| `kling-lipsync` | Kling Lip Sync | Kling AI | `/v1/ai/generate/video` | standard; 1-60 s |
| `kling-motion-3.0` | Kling 3.0 Motion Control | Kling AI | `/v1/ai/generate/video` | 1080p; 1-30 s |
| `kling-motion-2.6` | Kling 2.6 Motion Control | Kling AI | `/v1/ai/generate/video` | 1080p; 1-30 s |
| `kling-sfx` | Kling Sound Effects | Kling AI | `/v1/ai/generate/sfx` | from a prompt, or from a video (3-20 s clip) |
| `hailuo-h3` | Hailuo H3 | MiniMax | `/v1/ai/generate/video` | 768p, 1080p; 4-15 s; last frame |
| `hailuo-h3-max` | Hailuo H3 Max | MiniMax | `/v1/ai/generate/video` | 480p, 768p, 1080p; 5-15 s; last frame |
| `hailuo-h3-highspeed` | Hailuo H3 Highspeed | MiniMax | `/v1/ai/generate/video` | 480p, 768p, 1080p; 4-15 s; last frame |
| `hailuo-h3-lite` | Hailuo H3 Lite | MiniMax | `/v1/ai/generate/video` | 480p, 768p, 1080p; 4-15 s; last frame |
| `hailuo-h3-regen` | Hailuo H3 Regenerate | MiniMax | `/v1/ai/generate/video` | 2k; 5-15 s |
| `minimax-music-3.0` | MiniMax Music 3.0 | MiniMax | `/v1/ai/generate/music` | optional `lyrics`, `instrumental` |
| `minimax-music-2.6` | MiniMax Music 2.6 | MiniMax | `/v1/ai/generate/music` | optional `lyrics`, `instrumental` |
| `pixverse-v6-max` | PixVerse V6 Max | PixVerse | `/v1/ai/generate/video` | 720p, 1080p; 1-15 s |
| `pixverse-v7` | PixVerse V7 | PixVerse | `/v1/ai/generate/video` | 480p, 720p, 1080p; 3-30 s; reference images |
| `hunyuan-image-3.5` | Hunyuan Image 3.5 | Hunyuan | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 5 reference images; `num_images` 1-4 with `image_set`; transparent background |
| `hunyuan-world-panorama` | Hunyuan World 360 Panorama | Hunyuan | `/v1/ai/generate/image` | sizes 1K; up to 1 reference images |
| `magi-2.0` | MAGI 2.0 | Sand AI | `/v1/ai/generate/video` | 1080p; 4-30 s |
| `vega-image-2.0-pro` | Vega Image 2.0 Pro | Vega | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 6 reference images; `num_images` 1-4; transparent background |
| `vega-image-1.5-pro` | Vega Image 1.5 Pro | Vega | `/v1/ai/generate/image` | sizes 1K, 2K, 4K; up to 10 reference images; `num_images` 1-4 |
| `vega-1.5-lite` | Vega 1.5 Lite | Vega | `/v1/ai/generate/video` | 480p, 720p, 1080p; 2-30 s; last frame |
| `midjourney-v8.2` | Midjourney v8.2 | Midjourney | `/v1/ai/generate/image` | sizes 1K; text only |
| `midjourney-niji-7` | Midjourney niji 7 | Midjourney | `/v1/ai/generate/image` | sizes 1K; text only |
| `mureka-song-9.5` | Mureka 9.5 Song | Mureka | `/v1/ai/generate/music` | needs `lyrics` |
| `mureka-easy-song-9.5` | Mureka 9.5 Easy Song | Mureka | `/v1/ai/generate/music` | prompt only |
| `mureka-instrumental-9.5` | Mureka 9.5 Instrumental | Mureka | `/v1/ai/generate/music` | prompt only |
| `elevenlabs-music-2.5` | ElevenLabs Music | ElevenLabs | `/v1/ai/generate/music` | length 15/30/60/120/180 s |
| `elevenlabs-sfx-v3` | ElevenLabs Sound Effects | ElevenLabs | `/v1/ai/generate/sfx` | 1-30 s |

<!-- producer-models:end -->

---

## Image Generation Models

`POST /v1/ai/generate/image`. The default model, when you send none, is `gpt-image-2.5-flare`; the examples in
these docs use `seedream-5-0-260128`. USD per image:

| ID | Model | Price |
|----|-------|-------|
| `seedream-5-0-260128` | SeedDream 5.0 Lite | $0.0315 |
| `dola-seedream-5-5-261028` | Seedream 5.5 (aliases `seedream-5-5`, `seedream-5.5`) | 1K/1.5K $0.02, 2K $0.035, 3K/4K $0.079, plus $0.008 per reference image |
| `dola-seedream-5-0-pro-260628` | SeedDream 5.0 Pro | 1K $0.045, larger $0.09, plus $0.003 input |
| `seedream-4-5-251128` | SeedDream 4.5 | $0.036 |
| `seedream-4-0-250828` | SeedDream 4.0 | $0.03 |
| `flux-1.1-pro` | FLUX 1.1 Pro | $0.04 |
| `flux-kontext-pro` | FLUX Kontext Pro | $0.04 |
| `flux-2-pro` | FLUX.2 Pro | 1K $0.03, 2K $0.075, 4K $0.255 |
| `gpt-image-2` | GPT Image 2 | 1K $0.006, 2K $0.053, 4K $0.211 |
| `gpt-image-2.5-flare`, `gpt-image-2.5-sunburst` | GPT Image 2.5 | low $0.015644, medium $0.023663, high $0.067124 |
| `gpt-image-2.6-flare`, `gpt-image-2.6-sunburst` | GPT Image 2.6 | low $0.033062, medium $0.051812, high $0.061082 |
| `mai-image-2.5-flash` | MAI-Image 2.5 Flash | $0.022 |
| `mai-image-2.7` | MAI-Image 2.7 | $0.034816 |
| `mai-image-2.7-flash` | MAI-Image 2.7 Flash | $0.01024 |
| `grok-imagine-image` | Grok Imagine | $0.02 |
| `grok-imagine-image-pro` | Grok Imagine Pro | 1K $0.05, 2K/4K $0.07 |
| `ida-q-image-2` | [IDA Q Image 2](/api/ida-q#ida-q-image-2) (asynchronous) | $0.08 to $0.70, by size and preset |

Producer image models (Nano Banana, Kling Image, Midjourney, Hunyuan, Vega Image) are in
[Producer models](#producer-models).

---

## Video Generation Models

`POST /v1/ai/generate/video`. See [Video Generation](/api/video-generation) for parameters and
[pricing](/guides/pricing) for the full tables.

| ID | Price (USD) |
|----|-------------|
| `seedance-2-0-mini` | $0.0035 per 1K output tokens (about $0.38 for 5 s at 720p) |
| `seedance-1-0-pro-fast-251015` | $0.001 per 1K output tokens |
| `seedance-2-0-fast` | $0.0056 per 1K output tokens |
| `seedance-2-0-pro` | $0.007 per 1K (480p, 720p), $0.0077 (1080p), $0.004 (4K) |
| `seedance-2-5` | $0.0107 per 1K output tokens |
| `seedance-2-6` | $0.0117 per 1K (720p), $0.0128 (1080p), $0.0052 (4K) |
| `grok-imagine-video-1.5` | $0.14 per second |

The other video, avatar, lip sync and motion control models are in [Producer models](#producer-models).

---

## Chat and LLM Models

### Chat models

| ID | Input $/1M | Output $/1M |
|----|-----------:|------------:|
| `gpt-6.2-sol` | 2.00 | 10.00 |
| `gpt-6.1-terra` | 1.00 | 5.00 |
| `gpt-6-luna` | 0.10 | 0.50 |
| `gpt-5.6-sol` | 5.00 | 30.00 |
| `gpt-5.6-terra` | 2.00 | 12.00 |
| `gpt-5.6-luna` | 0.20 | 1.20 |
| `gpt-5.4` | 2.50 | 15.00 |
| `gpt-5.4-mini` | 0.75 | 4.50 |

Use these IDs on `POST /v1/ai/chat/completions` (OpenAI-compatible, streaming and tools) and
`POST /v1/ai/agent`. `gpt-4o` is accepted and served and billed as `gpt-5.4`. Charges come from the real
token counts. See [Chat / LLM](/api/chat-llm).

---

## Music and Audio Models

### Music and sound effects

`POST /v1/ai/generate/music` and `POST /v1/ai/generate/sfx`. The models are in
[Producer models](#producer-models). See [Music & Audio](/api/music-audio).

### Text-to-Speech (TTS)

`POST /v1/ai/generate/speech`, billed per 1,000 characters. A shorter text is charged as 1,000 characters;
above that the charge is proportional.

| `model` | USD per 1K characters |
|---------|----------------------:|
| `grok` (default) | 0.015 |
| `ida-voice` (IDA Voice, up to 1,200 characters) | 0.03 |
| `azure-voice` | 0.03 (HD voices, the default) or 0.015 (standard voices) |
| `elevenlabs-multilingual-v2`, `elevenlabs-v3`, `elevenlabs-v4` | 0.120083 |
| `elevenlabs-flash-v2.5`, `elevenlabs-v4-turbo` | 0.060783 |
| `minimax-speech-2.8-hd` (`voice_id` required) | 0.120083 |
| `minimax-speech-2.8-turbo` (`voice_id` required) | 0.072643 |

### Speech-to-text and audio tools

| Endpoint | What it does | USD |
|----------|--------------|----:|
| `POST /v1/ai/transcribe` | Speech to text | 0.006 per started minute (`grok`: 0.001667) |
| `POST /v1/audio/stems` | Stem separation | 0.107181 per request, double for tracks over 120 s |
| `POST /v1/audio/master` | Mastering | 0.053591 per request |
| `POST /v1/audio/dub` | Voice translated lines | 0.107181 per started 20 segments |

## Analysis & Document Models

`POST /v1/ai/analyze/image` (OCR, faces, content safety): see [Image Analysis](/api/image-analysis).
Documents: see [Document Intelligence](/api/document-intelligence).

## 3D Generation Models

`POST /v1/ai/generate/3d`. See [3D Generation](/api/3d-generation).

| ID | USD per request |
|----|----------------:|
| `fh-lite-3d` | 0.160772 (`high` 0.96463, `ultra` 1.87567) |
| `fh-text-3d` | 0.267953 |
| `fh-fast-3d` | 0.321543 (`high` 0.535906) |
| `hunyuan-3d-3.6`, `hunyuan-3d-3.1` | 0.846154 (geometry 0.384615, texture 0.461538) |

`fh-pro-3d` is listed with `available: false` and cannot be generated.

## Other tools

| Page | What it covers |
|------|----------------|
| [Image Editing](/api/image-editing) | edit, IDA Q Edit, Image Layers, `/stability/{tool}` |
| [Image Processing](/api/image-processing) and [Background Removal](/api/background-removal) | FOTOhub image tools |
| [Virtual Try-On](/api/tryon) | `POST /v1/ai/tryon` |
| [Video Editing](/api/video-editing) | FFmpeg video operations |
| [Lip Sync](/api/lip-sync) | lip sync and face animation |
| [Shorts & Clips](/api/shorts-clips), [Story Studio](/api/story-studio) | video pipelines |
| [Gabriel AI](/api/gabriel-ai) | model selection |
| [MCP Server](/api/mcp) | tools for AI assistants |

## Model Availability

A model can be switched off temporarily. `GET /v1/models` hides it, and a call answers `400`
`model_not_available` with alternatives, before anything is charged. Do not hardcode a long list of model
IDs: read the live list.

## API Tiers

Tiers set rate limits only. Every call is paid from your wallet balance, and there is no monthly fee.

| Tier slug | Requests per minute | Activates at |
|-----------|--------------------:|--------------|
| `payg-basic` | 30 | default |
| `payg-standard` | 120 | $25 balance or $50 lifetime spend |
| `payg-premium` | 500 | $120 balance or $500 lifetime spend |
| `sub-enterprise` | 5,000 | contact sales: `POST /v1/tiers/enterprise/apply` |

Some endpoints have their own tighter limit. See [Rate Limits](/api/rate-limits) and
[Billing](/api/billing).
