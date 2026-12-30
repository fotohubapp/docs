# Quickstart

From nothing to a generated image in about five minutes.

## 1. Get a key

Create an account at [fotohub.app](https://fotohub.app), then open
[Console → Keys](https://fotohub.app/console/keys) and create a key. It is shown
once and looks like `fh_live_…`.

Top up the prepaid wallet in [Console → Wallet](https://fotohub.app/console/wallet).
API usage is billed from that wallet in USD, to six decimal places.

```bash
export FOTOHUB_API_KEY="fh_live_your_key_here"
```

## 2. Look before you spend

Two endpoints are **public — no key required** — and both are worth calling
before you write any code:

```bash
# The live model catalogue: ids, categories, per-unit USD rates
curl -s https://apis.fotohub.app/v1/models | head -c 400

# The authoritative rate table the biller actually uses
curl -s https://apis.fotohub.app/v1/pricing | head -c 400
```

Filter the list with `GET /v1/models?category=image`.

::: tip Price a run before you make it
`/v1/pricing` currently reports `"margin": 1.0`, meaning the price you are
charged is the upstream provider's own rate. Read the rate from the endpoint
rather than copying a number out of a guide — guides go stale, the endpoint
does not.
:::

## 3. Your first call

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "seedream-5-0-260128",
    "prompt": "a single green apple on a white studio backdrop, soft light",
    "aspect_ratio": "1:1"
  }'
```

It answers `200` with the result (balance and ids below are illustrative):

```json
{
  "model": "seedream-5-0-260128",
  "cost_usd": 0.0315,
  "currency": "USD",
  "billing": {
    "method": "wallet",
    "cost_usd": 0.0315,
    "balance_usd": 5.1486,
    "currency": "USD"
  },
  "usage": {
    "generated_images": 1,
    "resolution": "2048x2048",
    "generation_ms": 16998,
    "transfer_ms": 1800
  },
  "images": [
    {
      "id": "38eacb12-2bd9-46ce-aab1-5fce671a003a",
      "url": "https://s1.fotohub.app/storage/v1/object/sign/api-generations/…",
      "storage_path": "…/ai-gen-1789720747872-2ae9d8.png",
      "file_size": 122541
    }
  ]
}
```

::: warning Two things that surprise people here
`images[0].url` is a **signed URL with an expiry** — download the file or copy
it into your own storage rather than treating it as permanent.

The image object carries ~67 columns, most of them internal and null. Read
`id`, `url`, `storage_path` and `file_size`; ignore the rest. In particular
`width` and `height` on the image object come back `null` — the dimensions you
want are in `usage.resolution`.
:::

## 4. The only two response shapes

This is the single most useful thing to learn about the API, and it is worth
learning now rather than on your first timeout.

**Synchronous** — the result comes back on the same request. The connection is
held open for as long as generation takes.

| Endpoint | Returns |
|---|---|
| `POST /v1/ai/generate/image` (for example `seedream-5-0-260128`) | `images[]` |
| `POST /v1/ai/generate/music` (default model) | `audio_url` |
| `POST /v1/ai/generate/sfx` | `audio_url` |
| `POST /v1/ai/generate/speech` | `audio_url` |
| `POST /v1/ai/chat/completions` | message |
| `POST /v1/ai/generate/3d` with `fh-lite-3d` or `fh-text-3d` | the finished mesh |

**Asynchronous** — `202 Accepted` with a `job_id` and a `poll_url`, which you
poll until `status` is `completed` or `failed`.

| Submit | Poll |
|---|---|
| `POST /v1/ai/generate/video` | `GET /v1/ai/generate/video/{job_id}` |
| `POST /v1/ai/generate/image` with `model: ida-q-image-2` | `GET /v1/ai/generate/image/ida-q-image-2/{job_id}` |
| `POST /v1/ai/tryon` | `GET /v1/ai/tryon/{job_id}` |

Some other image and music models are queued too (`nano-banana-*`,
`kling-image-*`, `midjourney-*`, `lyria-3`, and others). They answer `202` the
same way, so treat a `job_id` in the answer as "poll `poll_url`".

An async submit looks like this:

```json
{
  "model": "ida-q-image-2",
  "job_id": "…",
  "status": "queued",
  "estimated_seconds": 25,
  "poll_url": "https://apis.fotohub.app/v1/ai/generate/image/ida-q-image-2/…"
}
```

The **charge happens at submit time**, not at completion. If the job then fails,
the charge is refunded.

## 5. Install an SDK

::: code-group

```bash [Python]
pip install fotohub
```

```bash [TypeScript]
npm install fotohub
```

```bash [CLI]
npm install -g fotohubapp-cli
```

:::

The Python client reads `FOTOHUB_API_KEY` from the environment when you do not
pass a key. The TypeScript client needs `apiKey`.

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub()  # reads FOTOHUB_API_KEY

result = client.generate_image(
    "a single green apple on a white studio backdrop",
    model="seedream-5-0-260128",
    aspect_ratio="1:1",
)

# generate_image returns a plain dict, not an object — subscript it.
print(result["images"][0]["url"])
print(result["cost_usd"], result["currency"])

print(client.get_balance())
print(client.list_models(category="image"))
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const result = await client.generateImage({
  model: "seedream-5-0-260128",
  prompt: "a single green apple on a white studio backdrop",
  aspect_ratio: "1:1",
});

const [image] = result.images as unknown as Array<{ url: string }>;
console.log(image.url);
```

:::

For video, both SDKs have a method that submits and polls for you:
`generate_seedance()` in Python, `generateSeedance()` in TypeScript, with any
current video model. For try-on use `wait_for_tryon()` / `waitForTryOn()`.

## 6. Handle the errors you will actually hit

| Status | Meaning | What to do |
|---|---|---|
| `400` | Missing or invalid field — e.g. no `prompt` | Fix the body; nothing was charged |
| `401` | Key missing, malformed or revoked | Check the `Authorization: Bearer` header |
| `402` | `insufficient_funds` — the wallet cannot cover the call | Top up in Console → Wallet |
| `429` | Rate limit | Back off and retry; see [Rate Limits](/api/rate-limits) |
| `5xx` | Engine failure | A failed generation is refunded; retry with the same `X-Idempotency-Key` |

A `402` is returned **before** any GPU is touched, so a wallet that is too thin
costs you nothing but the round trip.

## Where to go next

Pick the quickstart for what you are building:

- [Images](/guides/quickstart-image)
- [Video](/guides/quickstart-video) — asynchronous, priced per second
- [Audio, speech & music](/guides/quickstart-audio)
- [3D models](/guides/quickstart-3d)

Then: [Authentication](/api/authentication) ·
[Model catalogue](/api/models) ·
[API surface map](/api/surface-map) ·
[Webhooks](/guides/webhooks) ·
[Python SDK](/sdk/python)

## Or skip the code entirely

If what you want is an assistant that can do this for you, FOTOhub runs an MCP
server — many of these capabilities as tools, with sign-in instead of an API key.

- [FOTOhub in ChatGPT](/integrations/mcp-chatgpt) — published in the app directory
- [FOTOhub in Claude](/integrations/mcp-claude) — added as a custom connector
- [IDE setup](/integrations/mcp-ide-setup) — Cursor, VS Code, Cline

One thing to know before you switch: signing in through MCP spends your
subscription credits first and only then the prepaid USD wallet, whereas the
`fh_live_*` key you just used spends the wallet only.
