# Pricing & Cost Optimization

Understand how FOTOhub API pricing works and how to minimize costs for your use case.

## How Billing Works

The API is **prepaid, in US dollars**. You top up a wallet, every request is
priced in USD and deducted from that balance, and when the balance cannot cover a
request the API refuses it with `402` and charges nothing.

```
Wallet balance ($) − price of each request = remaining balance
```

Three things follow from that, and they surprise people coming from the web app:

- **Credits cannot pay for API usage.** Credits belong to a fotohub.app
  subscription. An account holding 5 000 credits and $0.00 in its wallet gets a
  402 on every API call. `GET /v1/billing/balance` returns
  `billing_model: "prepaid_wallet_usd"` and no credit field at all.
- **There is no invoice at the end of the month and no overage credit line.** You
  cannot spend money you have not already deposited.
- **Prices are the provider's own rate, 1:1.** The margin multiplier is `1.0`
  today, and every response that quotes a price also returns
  `provider_cost_usd` beside it so you can check that yourself. The exception is
  the [producer models](#producer-models), priced at the FOTOhub rate.

Prices are held to 6 decimal places, so a single cheap request can legitimately
cost $0.000398.

### Reading a price

`GET /v1/pricing` publishes every rate, and each one carries the **unit** it is
denominated in — you cannot infer the meter from the model name:

| Unit | Applies to |
|------|-----------|
| `per_second` | most video models |
| `per_1k_tokens` | Seedance video, and chat when quoted per 1K |
| `per_1m_tokens` | chat / LLM |
| `per_piece` | images |
| `per_1k_chars` | text-to-speech |
| `per_minute` | transcription, music, audio |
| `per_gb_month` | storage |

Each entry also carries `verified`. `true` means the figure was read off the
provider's own price list or invoice; `false` means it is our recorded copy of
their published rate and has not been reconciled against an invoice.
`GET /v1/pricing/audit` lists which models are in which bucket.

`GET /v1/models` shows the same default price as `request_price`, with the per-size grid in
`price_tiers_usd`.

### When a request costs more than one unit

The rate alone is not always the price of a request. These requests are charged for more than one unit, or for
a whole started block:

| Request | What is charged |
|---------|-----------------|
| Speech billed per character (every model except GPT Audio 1.5, which is billed per token) | At least 1,000 characters per request, proportional above that. 40 characters with `grok` cost $0.015, 1,500 cost $0.0225 |
| `azure-voice` with an HD voice | Double the `tts-azure` rate: $0.03 per 1,000 characters. Every default voice is HD |
| `POST /v1/audio/stems`, track over 120 s | Double: $0.214362 |
| `POST /v1/audio/dub` | $0.107181 per started 20 segments: 21 segments cost $0.214362 |
| `POST /v1/ai/generate/music` with `fotohub-music`, over 180 s | Double: $0.214362 |
| `POST /v1/ai/transcribe` | Per started minute |
| `POST /v1/video/remove-object` | $0.803859 per started 5 seconds of the window |
| `POST /v1/upscale/pro/video` | Per started 10 seconds of the span |
| A Seedance 2.0, 2.5 or 2.6 model with `reference_videos` | The seconds of the source clips count as well as the seconds of the result, together at least 5/3 of the result. We measure the clips. See [the example](/api/video-generation#extend-an-existing-video) |
| `POST /v1/ai/tryon` | Per delivered image |

Speech models of ElevenLabs and MiniMax are not in `GET /v1/pricing`; their rates are in
[Text-to-Speech](/api/music-audio#text-to-speech). The five `/stability/*` tools are listed there as
`stability_<tool>` at the price they are charged, and in `GET /stability/tools`.

A program can read these rules from `GET /v1/pricing` as well. The `output` leg of `grok-tts`, `tts-ida-voice`,
`tts-polly`, `tts-azure`, `audio_stems`, `audio_dub` and `fh-vremove-v2` has a `billing` object:

| Field | Meaning |
|-------|---------|
| `measured_by` | What is counted: `characters`, `seconds` or `segments` |
| `block_size`, `minimum_blocks`, `rounding` | The price is per block of this size, with at least this many blocks; `up` charges every started block, `none` charges in proportion |
| `threshold`, `above_threshold_price_usd` | One price up to the threshold, this price above it |

For `tts-azure`, `variants_usd` has the price of each voice tier (`std`, `hd`).

## Image Generation Costs

Charged per delivered image. Models with several columns are priced by size.

| Model | 1K | 2K | 4K |
|-------|---:|---:|---:|
| `mai-image-2.7-flash` | $0.01024 | $0.01024 | $0.01024 |
| `grok-imagine-image` | $0.02 | $0.02 | $0.02 |
| `mai-image-2.5-flash` | $0.022 | $0.022 | $0.022 |
| `seedream-4-0-250828` | $0.03 | $0.03 | $0.03 |
| `flux-2-pro` | $0.03 | $0.075 | $0.255 |
| `seedream-5-0-260128` | $0.0315 | $0.0315 | $0.0315 |
| `dola-seedream-5-5-261028` | $0.02 | $0.035 | $0.079 |
| `mai-image-2.7` | $0.034816 | $0.034816 | $0.034816 |
| `seedream-4-5-251128` | $0.036 | $0.036 | $0.036 |
| `flux-1.1-pro` | $0.04 | $0.04 | $0.04 |
| `flux-kontext-pro` | $0.04 | $0.04 | $0.04 |
| `grok-imagine-image-pro` | $0.05 | $0.07 | $0.07 |
| `gpt-image-2` | $0.006 | $0.053 | $0.211 |

GPT Image 2.5 and 2.6 are priced by `quality` (`low` / `medium` / `high`, default `high`):
`gpt-image-2.5-*` $0.015644 / $0.023663 / $0.067124, `gpt-image-2.6-*` $0.033062 / $0.051812 / $0.061082.
`dola-seedream-5-0-pro-260628` is $0.045 at 1K and $0.09 above it, plus $0.003 input.
`ida-q-image-2` is $0.08 to $0.70; see [IDA Q](/api/ida-q#pricing).

`dola-seedream-5-5-261028` (Seedream 5.5, aliases `seedream-5-5`, `seedream-5.5`)
adds **$0.008 per reference image**, up to 10. It also accepts `1.5K` ($0.02) and
`3K` ($0.079); a request that names no size renders and bills 2K.

::: tip
`seedream-5-0-260128` at $0.0315 is the default used in these docs. `flux-2-pro` costs
$0.255 at 4K against $0.03 at 1K, so check the column before scaling up.
:::

## Video Generation Costs

Producer video models are metered **per second of output** (see
[Producer video models](#producer-video-models)), so a clip costs `rate × duration`.
`grok-imagine-video-1.5` is $0.14 per second. The Seedance family is billed per output token.

### Seedance: priced per output token

The Seedance family is the exception. ByteDance bills it **per 1000 output
tokens**, and the token count is a function of resolution and duration:

```
tokens          = floor(tokens_per_frame × (24 × seconds + 1))
tokens_per_frame = frame pixel count / 1024
```

| Model | $/1K tokens | 5s @ 480p | 5s @ 720p | 5s @ 1080p |
|-------|------------:|----------:|----------:|-----------:|
| `seedance-1-0-pro-fast-251015` | $0.001 | | | |
| `seedance-2-0-mini` | $0.0035 | $0.177233 | $0.38115 | — |
| `seedance-2-0-fast` | $0.0056 | $0.283573 | $0.60984 | — |
| `seedance-2-0-pro` | $0.007 (480p/720p) · $0.0077 (1080p) · $0.004 (4K) | $0.354466 | $0.7623 | $1.886693 |
| `seedance-2-5` | $0.0107 | $0.518276 | $1.16523 | — |
| `seedance-2-6` | $0.0117 (720p) · $0.0128 (1080p) · $0.0052 (4K) | — | $1.2636 | $3.1104 |

`seedance-2-0-pro` and `seedance-2-6` reach 4K ($3.9204 and $5.0544 for 5
seconds). `seedance-2-6` renders 720p, 1080p and 4K (no 480p), 4 to 30 seconds. You do not have to do
this arithmetic yourself:
`GET /v1/pricing?model=seedance-2-5` returns `token_formula` and worked
`examples`, and `POST /v1/billing/estimate` prices a specific duration.

::: info Long clips
`seedance-2-5` renders up to 30 seconds in a single request —
648 900 output tokens, **$6.94** at 720p. Draft at 480p first: the same 30
seconds is $3.09 there, and a 5-second test is $0.52.

Native audio is included at both resolutions. With a **source video** the rate is $0.0064
per 1K instead of $0.0107, but the seconds of the source count too: that same
30-second 720p clip is $8.30 as an edit of a 30-second source. The 2.0 and 2.6
models count a source in the same way. See
[the example](/api/video-generation#extend-an-existing-video).
:::

## Producer models

These models are billed to the wallet like every other API request, at the same rate as in the FOTOhub app,
converted to US dollars. They are not provider-rate 1:1 and `/v1/pricing` returns no `provider_cost_usd` for them.
A request is rounded up to the next $0.000001. For IDs, endpoints and limits see the
[models catalog](/api/models#producer-models).

### Producer image models

<!-- producer-image:start -->
| Model ID | Name | Producer | USD per image | Surcharges and variants |
|---|---|---|---|---|
| `nano-banana-4.0` | Nano Banana 4.0 | Google | 1K $0.050405 · 2K $0.07116 · 4K $0.146768 | +$0.002965 per reference image |
| `nano-banana-3.6` | Nano Banana 3.6 | Google | 1K $0.050405 · 2K $0.07116 · 4K $0.146768 | +$0.002965 per reference image |
| `nano-banana-3.1` | Nano Banana 3.1 | Google | 1K $0.081538 · 2K $0.121565 · 4K $0.182348 | — |
| `nano-banana-3.1-lite` | Nano Banana 3.1 Lite | Google | 1K $0.04151 · 2K $0.048923 · 4K $0.0593 | — |
| `nano-banana-3.0` | Nano Banana 3.0 | Google | 1K $0.163075 · 2K $0.163075 · 4K $0.289088 | — |
| `nano-banana-2.5` | Nano Banana 2.5 | Google | 1K $0.04744 · 2K $0.04744 · 4K $0.04744 | — |
| `kling-image-4.0` | Kling Image 4.0 | Kling AI | 2K $0.07709 · 4K $0.114153 | +$0.004448 per reference image |
| `kling-image-4.0-long` | Kling Image 4.0 Long | Kling AI | length `short` (default): 1K $0.283158 · 2K $0.339493 · 4K $0.407688 | length `medium`: 1K $0.564833 · 2K $0.659713 · 4K $0.791655; length `long`: 1K $0.94287 · 2K $1.036268 · 4K $1.242335; skill `webpage`: 1K $0.659713 · 2K $0.716048 · 4K $0.85985 |
| `kling-image-3.0` | Kling Image 3.0 | Kling AI | 1K $0.034098 · 2K $0.034098 · 4K $0.068195 | — |
| `kling-image-3.0-omni` | Kling Image 3.0 Omni | Kling AI | 1K $0.034098 · 2K $0.034098 · 4K $0.068195 | — |
| `hunyuan-image-3.5` | Hunyuan Image 3.5 | Hunyuan | 1K $0.02965 · 2K $0.038545 · 4K $0.051888 | transparent: 1K $0.044475 · 2K $0.057818 · 4K $0.07709 |
| `hunyuan-world-panorama` | Hunyuan World 360 Panorama | Hunyuan | 1K $0.92508 | — |
| `vega-image-2.0-pro` | Vega Image 2.0 Pro | Vega | 1K $0.01186 · 2K $0.026685 · 4K $0.034098 | +$0.014825 per reference image; quality `low`: 1K $0.00593 · 2K $0.01186 · 4K $0.014825; quality `high`: 1K $0.045958 · 2K $0.102293 · 4K $0.128978; quality `xhigh`: 1K $0.081538 · 2K $0.182348 · 4K $0.228305; quality `max`: 1K $0.180865 · 2K $0.40917 · 4K $0.514428 |
| `vega-image-1.5-pro` | Vega Image 1.5 Pro | Vega | 1K $0.081538 · 2K $0.180865 · 4K $0.228305 | +$0.019273 per reference image |
| `midjourney-v8.2` | Midjourney v8.2 | Midjourney | 1K $0.120083 | one request returns 4 images |
| `midjourney-niji-7` | Midjourney niji 7 | Midjourney | 1K $0.120083 | one request returns 4 images |
<!-- producer-image:end -->

### Producer video models

Audio is included in the per-second rate where the model produces it.

<!-- producer-video:start -->
| Model ID | Name | Producer | USD per second | Length | Example |
|---|---|---|---|---|---|
| `veo-3.1` | Veo 3.1 | Google | 720p $0.240165 · 1080p $0.240165 | 4/6/8 s | 6 s at 720p: $1.44099 |
| `veo-3.1-fast` | Veo 3.1 Fast | Google | 720p $0.096363 · 1080p $0.120083 | 4/6/8 s | 6 s at 720p: $0.578175 |
| `veo-omni-1.2-flash` | Veo Omni 1.2 Flash | Google | 360p $0.084503 · 720p $0.084503 · 1080p $0.126013 | 3-15 s | 5 s at 720p: $0.422513 |
| `kling-4.5-preview` | Kling 4.5 Preview | Kling AI | 480p $0.080055 · 720p $0.120083 · 1080p $0.2965 | 3-45 s | 5 s at 720p: $0.600413 |
| `kling-4.0` | Kling 4.0 | Kling AI | 720p $0.18976 · 1080p $0.283158 | 3-30 s | 5 s at 720p: $0.9488 |
| `kling-4.0-omni` | Kling 4.0 Omni | Kling AI | 720p $0.18976 · 1080p $0.283158 | 3-30 s | 5 s at 720p: $0.9488 |
| `kling-4.0-flash` | Kling 4.0 Flash | Kling AI | 720p $0.114153 · 1080p $0.152698 | 3-20 s | 5 s at 720p: $0.570763 |
| `kling-3.0` | Kling 3.0 | Kling AI | 720p $0.102293 · 1080p $0.134908 | 3-15 s | 5 s at 720p: $0.511463 |
| `kling-3.0-turbo` | Kling 3.0 Turbo | Kling AI | 720p $0.134908 · 1080p $0.169005 | 3-15 s | 5 s at 720p: $0.674538 |
| `kling-3.0-omni` | Kling 3.0 Omni | Kling AI | 720p $0.102293 · 1080p $0.134908 | 3-15 s | 5 s at 720p: $0.511463 |
| `kling-o1` | Kling O1 | Kling AI | 720p $0.102293 · 1080p $0.134908 | 3-15 s | 5 s at 720p: $0.511463 |
| `hailuo-h3` | Hailuo H3 | MiniMax | 768p $0.096363 · 1080p $0.120083 | 4-15 s | 5 s at 768p: $0.481813 |
| `hailuo-h3-max` | Hailuo H3 Max | MiniMax | 480p $0.060783 · 768p $0.096363 · 1080p $0.120083 | 5-15 s | 5 s at 480p: $0.303913 |
| `hailuo-h3-highspeed` | Hailuo H3 Highspeed | MiniMax | 480p $0.048923 · 768p $0.072643 · 1080p $0.108223 | 4-15 s | 5 s at 480p: $0.244613 |
| `hailuo-h3-lite` | Hailuo H3 Lite | MiniMax | 480p $0.031133 · 768p $0.048923 · 1080p $0.072643 | 4-15 s | 5 s at 480p: $0.155663 |
| `pixverse-v6-max` | PixVerse V6 Max | PixVerse | 720p $0.0593 · 1080p $0.1186 | 1-15 s | 5 s at 720p: $0.2965 |
| `pixverse-v7` | PixVerse V7 | PixVerse | 480p $0.044475 · 720p $0.085985 · 1080p $0.17197 | 3-30 s | 5 s at 720p: $0.429925 |
| `magi-2.0` | MAGI 2.0 | Sand AI | 1080p $0.096363 | 4-30 s | 5 s at 1080p: $0.481813 |
| `vega-1.5-lite` | Vega 1.5 Lite | Vega | 480p $0.054853 · 720p $0.108223 · 1080p $0.216445 | 2-30 s | 5 s at 720p: $0.541113 |
<!-- producer-video:end -->

### Avatar, lip sync and motion control

Billed on the length of the audio or video you send, measured by us.

<!-- producer-scene:start -->
| Model ID | Name | Producer | USD per second | Length | Example |
|---|---|---|---|---|---|
| `kling-avatar` | Kling Avatar | Kling AI | 1080p $0.134908 | 2-300 s | 5 s at 1080p: $0.674538 |
| `kling-lipsync` | Kling Lip Sync | Kling AI | $0.00593 | 1-60 s, billed in 5 s blocks | 5 s: $0.02965 |
| `kling-motion-3.0` | Kling 3.0 Motion Control | Kling AI | 1080p $0.203103 | 1-30 s | 5 s at 1080p: $1.015513 |
| `kling-motion-2.6` | Kling 2.6 Motion Control | Kling AI | 1080p $0.134908 | 1-30 s | 5 s at 1080p: $0.674538 |
| `hailuo-h3-regen` | Hailuo H3 Regenerate | MiniMax | 2k $0.060783 | 5-15 s | 5 s at 2k: $0.303913 |
<!-- producer-scene:end -->

### Producer music models

One price per request, except `elevenlabs-music-2.5`: it is billed per second and the total is rounded up
to the next $0.001483 (also the minimum). The table shows the exact charge of every length.

<!-- producer-music:start -->
| Model ID | Name | Producer | USD |
|---|---|---|---|
| `lyria-3` | Lyria 3 | Google | $0.048923 per request |
| `lyria-3-pro` | Lyria 3 Pro | Google | $0.096363 per request |
| `minimax-music-3.0` | MiniMax Music 3.0 | MiniMax | $0.180865 per request |
| `minimax-music-2.6` | MiniMax Music 2.6 | MiniMax | $0.180865 per request |
| `mureka-song-9.5` | Mureka 9.5 Song | Mureka | $0.180865 per request |
| `mureka-easy-song-9.5` | Mureka 9.5 Easy Song | Mureka | $0.600413 per request |
| `mureka-instrumental-9.5` | Mureka 9.5 Instrumental | Mureka | $0.180865 per request |
| `elevenlabs-music-2.5` | ElevenLabs Music | ElevenLabs | 15 s $0.050405 · 30 s $0.099328 · 60 s $0.198655 · 120 s $0.39731 · 180 s $0.594483 |
<!-- producer-music:end -->

### Producer sound effects

`kling-sfx` has one price per request. `elevenlabs-sfx-v3` is billed per second of `duration`.
The total of a request is rounded up to the next $0.001483, which is also the minimum charge.

<!-- producer-sfx:start -->
| Model ID | Name | Producer | USD |
|---|---|---|---|
| `kling-sfx` | Kling Sound Effects | Kling AI | $0.042993 per request |
| `elevenlabs-sfx-v3` | ElevenLabs Sound Effects | ElevenLabs | $0.002402 per second, the total rounded up (1 s $0.002965, 5 s $0.013343, 10 s $0.025203, 30 s $0.072643); `duration` 1-30 |
<!-- producer-sfx:end -->

Exact charge of `elevenlabs-sfx-v3` by length:

<!-- producer-seconds:elevenlabs-sfx-v3:start -->
| Length | USD | Length | USD | Length | USD |
|---|---|---|---|---|---|
| 1 s | $0.002965 | 11 s | $0.026685 | 21 s | $0.051888 |
| 2 s | $0.00593 | 12 s | $0.02965 | 22 s | $0.05337 |
| 3 s | $0.007413 | 13 s | $0.032615 | 23 s | $0.056335 |
| 4 s | $0.010378 | 14 s | $0.034098 | 24 s | $0.057818 |
| 5 s | $0.013343 | 15 s | $0.037063 | 25 s | $0.060783 |
| 6 s | $0.014825 | 16 s | $0.038545 | 26 s | $0.063748 |
| 7 s | $0.01779 | 17 s | $0.04151 | 27 s | $0.06523 |
| 8 s | $0.019273 | 18 s | $0.044475 | 28 s | $0.068195 |
| 9 s | $0.022238 | 19 s | $0.045958 | 29 s | $0.069678 |
| 10 s | $0.025203 | 20 s | $0.048923 | 30 s | $0.072643 |
<!-- producer-seconds:elevenlabs-sfx-v3:end -->

## Chat / LLM Costs

`/v1/ai/chat/completions` bills the tokens you actually use. Output tokens cost
4-8x input, so the two are rated separately.

| Model | $/1M in | $/1M out |
|-------|--------:|---------:|
| `gpt-6.2-sol` | $2.00 | $10.00 |
| `gpt-6.1-terra` | $1.00 | $5.00 |
| `gpt-6-luna` | $0.10 | $0.50 |
| `gpt-5.6-sol` | $5.00 | $30.00 |
| `gpt-5.6-terra` | $2.00 | $12.00 |
| `gpt-5.6-luna` | $0.20 | $1.20 |
| `gpt-5.4` | $2.50 | $15.00 |
| `gpt-5.4-mini` | $0.75 | $4.50 |

A 75-token prompt with a 150-token answer is **$0.000195** on `gpt-5.6-luna`.

Pass the model ID exactly as listed. `gpt-4o` is redirected to `gpt-5.4` and billed at its rate. For a per-request breakdown, read `billing.legs` in the response. See the [Chat/LLM reference](/api/chat-llm).

## Storage Costs

FOTOhub-managed buckets are metered **hourly against the bytes you are holding**,
and the accrual is deducted from the same wallet:

| | Rate |
|-|-----:|
| Per GB-month | $0.0245 |
| Per GB-hour | $0.00003356 |

Holding 100 GB for a full month costs $2.45. Every storage class prices at the
Standard rate. Bring-your-own-bucket
destinations are billed by your own storage provider, not by FOTOhub.

**S3 Enterprise buckets bought in `wallet` mode take a prepayment** at purchase
(about 1.5 days of full-quota storage, at least $0.15; `reservation_usd`). The
bucket's hourly charges are drawn from it first and only then from your wallet;
`reservation_remaining_usd` shows what is left, and deleting the bucket refunds
the remainder (`api_refund`, reason `s3_reservation_unused`). See
[Billing modes](/api/storage#billing-modes).

## Free Operations

These cost **$0.00** and never touch the wallet:

- Gabriel AI classify / suggest / recommend
- Translation (`/v1/ai/translate`, up to 10 000 characters per request)
- Model catalog queries (`/v1/models`, `/v1/pricing`, `/v1/plans`)
- Billing, balance and usage queries
- Webhook management

They still consume your rate limit.

## When a Request Fails

Nothing is charged for a request that never produced output. Two distinct cases:

**Empty wallet** — `402`, before the provider is called, so there is nothing to
refund:

```json
{
  "error": "insufficient_funds",
  "message": "Insufficient funds: this request costs $0.381150 but your balance is $0.120000. Top up your wallet with at least $0.261150 to continue. The FOTOhub API is prepaid: no credits or subscription plan can pay for API usage.",
  "required_usd": 0.38115,
  "balance_usd": 0.12,
  "shortfall_usd": 0.26115,
  "charged": false,
  "charged_usd": 0,
  "topup_url": "https://fotohub.app/console/wallet"
}
```

Read `shortfall_usd` to size the top-up.

**Provider failure after the charge** — the wallet is refunded and the error says
so explicitly (`"No charge was made for this request."`). If you do not see that
sentence, reconcile against `GET /v1/tiers/usage` rather than assuming.

**Delivery to your bucket failed** — when a generation sent to your bucket with
`output` cannot be delivered after the retries, the generation charge is refunded
through that generation's normal refund (`refunded: true`; a few generation
types are refunded by support instead) and the file stays at its result URL. See
[When delivery fails](/guides/bucket-delivery#when-delivery-fails).

**Refused before anything moved** — these also charge nothing, and say so with
`charged: false` or in the message:

- `409 price_changed` — you confirmed a price with `quote_credits` and it is no longer
  that price. Show the new figure and resend; see
  [Confirmed prices](/api/billing#confirmed-prices).
- `400 url_blocked` — a media URL you passed is not a public `https` address; see
  [URL refused](/api/errors#url-refused-400).
- `PRICING_NOT_CONFIGURED` — the video model has no price configured on our side, so it
  is refused rather than billed at a guess. With an API key it is a refunded `424` with the
  code inside the `detail` text; over an MCP (OAuth) connection it is a `503` with
  `detail.code`. See [Pricing not configured](/api/errors#pricing-not-configured-424-503).

## Cost Optimization Tips

### 1. Estimate before you spend

`POST /v1/billing/estimate` prices a batch from the same rate table and the same
quote builders that bill it:

```python
estimate = client.estimate_cost([
    {"type": "generate_image", "model": "seedream-5-0-260128", "count": 100},
    {"type": "generate_video", "model": "seedance-2-0-mini", "duration": 5, "count": 20},
    {"type": "chat", "model": "gpt-5.6-luna",
     "input_tokens": 400_000, "output_tokens": 100_000},
])
print(f"${estimate['total_usd']} affordable: {estimate['sufficient']}")
```

Read **`sufficient`** rather than comparing numbers yourself: it is the server's
own answer. It is `null` (not known) when part of the batch has no published rate
(`priced: false`, `amount_usd: null` — never a misleading `0`) and the rest fits, or when the
balance could not be read; see [the three values](/api/billing#post-v1-billing-estimate).

Pass the fields the meter needs: `duration` for a per-second model,
`input_tokens`/`output_tokens` for chat, `image_size` for a resolution-stepped
image. An operation that omits them comes back unpriced with a reason instead of
a guess.

`model` can be the name you send to the endpoint (`grok`) or the name in the price list (`grok-tts`). The estimate
follows the rules in [When a request costs more than one unit](#when-a-request-costs-more-than-one-unit): speech is
counted in proportion to `characters` with the 1,000-character minimum, an HD voice (`voice` or `tier: "hd"`) at twice
the rate, long stems and long music by `duration` in seconds, dubbing by `segments`. Without the size, the smallest
request is quoted. A video length that the model cannot render is quoted at the length you will be charged for; the
line then has `duration` and `duration_requested`.

### 2. Draft cheap, finish expensive

Previews do not need the final model or size:

```python
# Preview: the cheapest Seedance tier
preview = client.generate_seedance(prompt="A paper boat on a river", model="seedance-2-0-mini")

# Final
final = client.generate_seedance(prompt="A paper boat on a river", model="seedance-2-5")
```

The same applies within one model: draft at 480p, deliver at 720p.

### 3. Send the resolution you actually want

Several image models price by size. Send `image_size` explicitly; the price of each size is in the
tables above. A 4K `flux-2-pro` render costs 8.5 times a 1K one.

### 4. Use Gabriel AI for model selection

Gabriel is free and picks the cheapest model that can do the job:

```python
route = client.gabriel_classify(prompt="Generate a simple product photo")
print(route["model_selected"])
```

Then price what it chose with `GET /v1/pricing?model=<id>` before dispatching.

### 5. Cap your own spending

A wallet is already a hard ceiling, but you can set a lower monthly one — useful
for a shared key or an experiment you do not want draining a funded account:

```python
client.set_overage_limit(15)  # stop at $15 of spend this calendar month
```

Pass `0` or `null` to disable it and let the wallet balance be the only cap.

### 6. Monitor the balance you actually spend from

```python
balance = client.get_balance()
if balance["wallet"]["balance_usd"] < 5:
    # Top up, or stop dispatching work
    pass
```

There is no credit field to read here. `spend.this_month_usd` and
`spend.monthly_limit_usd` show the running total against any cap you set.

## Account Tiers

Tiers set **rate and concurrency limits**. They do not include an allowance and
they do not change prices — every account pays the same USD rate for the same
model and pays it out of its own wallet.

The pay-as-you-go tiers activate automatically from wallet balance or lifetime
spend, with no subscription:

| Tier | Unlocks at | RPM | Concurrent jobs | Max upload |
|------|-----------|----:|----------------:|-----------:|
| PAYG Basic | $0 | 30 | 3 | 25 MB |
| PAYG Standard | $25 balance or $50 lifetime spend | 120 | 10 | 100 MB |
| PAYG Premium | $120 balance or $500 lifetime spend | 500 | 30 | 500 MB |

Above that, Enterprise is provisioned by sales:

| Tier | Price | RPM | Concurrent jobs | Support |
|------|-------|----:|----------------:|---------|
| Enterprise | Custom | 5000 | 200 | Custom SLA |

Apply at `POST /v1/tiers/enterprise/apply` — it cannot be self-served.

**Paid API plans were retired on 2026-08-13.** There is nothing to subscribe to
and nothing to cancel: every tier is free, and it unlocks on your own wallet. So
the only way to raise your limits is to top up — which is also the cheaper one,
since from $500 up a top-up earns a
[volume bonus of 5–20%](#top-up-packages-and-the-volume-bonus) in extra spendable
dollars that a monthly fee never gave you.

See [Rate Limits](/api/rate-limits) for the burst windows and the
`X-RateLimit-*` headers.

## Top-Up Packages and the Volume Bonus

Fund the wallet with a package or any custom amount between **$10** and
**$15,000**. From $500 up, the top-up earns a **volume bonus** — extra real
dollars credited in the same transaction as the payment, spendable on any
operation, with no expiry:

| Slug | You pay | Bonus | Credited to wallet |
|------|--------:|------:|-------------------:|
| `topup-50` | $15 | — | $15 |
| `topup-100` | $25 | — | $25 |
| `topup-250` | $60 | — | $60 |
| `topup-500` | $120 | — | $120 |
| `scale-500` | $500 | +$25 (5%) | $525 |
| **`scale-1000`** | **$1,000** | **+$100 (10%)** | **$1,100** |
| `scale-2000` | $2,000 | +$240 (12%) | $2,240 |
| `scale-3000` | $3,000 | +$390 (13%) | $3,390 |
| `scale-5000` | $5,000 | +$750 (15%) | $5,750 |
| `scale-7500` | $7,500 | +$1,275 (17%) | $8,775 |
| `scale-10000` | $10,000 | +$1,800 (18%) | $11,800 |
| **`scale-15000`** | **$15,000** | **+$3,000 (20%)** | **$18,000** |

The bonus is a function of the money, not of the package: typing `2500` into a
custom top-up earns the same 13% as any $2,500 preset would. Rungs do not stack —
only the highest one at or below your amount applies — and the bonus is floored to
the cent, so a $499 top-up earns nothing. Aim at the round numbers.

::: warning The four starter slugs are not their amounts
`topup-50` charges **$15**, `topup-100` **$25**, `topup-250` **$60** and
`topup-500` **$120** — historical names from the pre-USD PLN pricing. The
`scale-*` slugs do match their dollar amounts. Read `amount_usd` and `total_usd`
from `GET /v1/billing/topup/packages` rather than hardcoding any of it.
:::

Above $15,000, apply at `POST /v1/tiers/enterprise/apply` for invoicing. See
[Billing](/api/billing#get-v1-billing-topup-packages) for the full endpoint
contract and the machine-readable bonus ladder.
