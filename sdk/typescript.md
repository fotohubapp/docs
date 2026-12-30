# TypeScript SDK

The official TypeScript / JavaScript client for the FOTOhub API. This page documents
**`fotohub` 1.10.0**, the version on npm.

Source: [github.com/fotohubapp/sdk-node](https://github.com/fotohubapp/sdk-node) ·
Package: [npmjs.com/package/fotohub](https://www.npmjs.com/package/fotohub)

::: tip Typings are older than the API
Some 1.10.0 result types describe an earlier version of the API (credits, plain URL strings).
Where the live response differs, the examples on this page cast to the real shape.
:::

## Installation

```bash
npm install fotohub
```

Requires Node.js 18+ or another runtime with a global `fetch`. The package has no runtime
dependencies.

## Authentication

Create an API key in [Console → Keys](https://fotohub.app/console/keys) and pass it to the
constructor. The client does not read environment variables itself, and throws `FotoHubError`
(`missing_api_key`) when `apiKey` is empty.

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });
```

The key is sent as `Authorization: Bearer <key>`. Keep it on the server, never in a browser bundle.

## Client configuration

| Option | Type | Default |
|---|---|---|
| `apiKey` | `string` | required |
| `baseUrl` | `string` | `"https://apis.fotohub.app"` |
| `timeout` | `number` (ms, per HTTP request) | `60000` |
| `maxRetries` | `number` | `3` |
| `fetch` | `typeof fetch` | `globalThis.fetch` |

Generation options use the API's own `snake_case` names (`aspect_ratio`, `num_images`,
`image_url`). `tryOn()` and the polling options use `camelCase` (`personImageUrl`, `pollInterval`,
`maxWait`).

## Images

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const result = await client.generateImage({
  prompt: "Product shot of a ceramic mug on oak, soft daylight",
  model: "seedream-5-0-260128", // the default
  aspect_ratio: "4:3",
  image_size: "2K",
  num_images: 2,
});

const images = result.images as unknown as Array<{ url: string }>;
for (const image of images) console.log(image.url);

const { cost_usd } = result as unknown as { cost_usd: number };
console.log(cost_usd, "USD");
```

`GenerateImageOptions`: `prompt`, `model`, `width`, `height`, `aspect_ratio`, `num_images`,
`image_size`, `negative_prompt`, `style`, `seed`, `guidance_scale`, `steps`, `output_format`,
`reference_image_url`, `reference_strength`. Which of them a model honours is listed under
[Image Generation](/api/image-generation).

Result URLs are signed and expire: download what you want to keep.

Some models (`nano-banana-*`, `kling-image-*`, `midjourney-*`, `vega-image-*`,
`hunyuan-image-3.5`) are queued: the call returns a `job_id`, and you poll
`GET /v1/ai/generate/image/{job_id}` with the [helper below](#features-without-a-method-in-1-10-0).

`client.generateIdaQ()` calls the earlier `ida-q-image` model, which is switched off. Use
`ida-q-image-2` with the same helper: see [IDA Q Image](/api/ida-q).

### Edit, analyse, prompts

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });
const url = "https://example.com/photo.jpg";

await client.editImage({ image_url: url, mode: "bgswap", prompt: "on a marble table" });
await client.analyzeImage({ image_url: url, features: ["labels", "ocr"] });

const better = await client.enhancePrompt("a mug", "product photography");
console.log(better);
```

`removeBackground()` and `upscaleImage()` do not work in 1.10.0: they send an edit mode that the API
refuses with `400`. Nothing is charged. Use `stabilityRemoveBackground()` and `stabilityUpscale()`, or call
[`POST /v1/images/remove-background`](/api/background-removal#remove-background) with an image URL.

`stabilityUpscale`, `stabilityRemoveBackground` and `stabilityErase` take base64 images and return base64.
`stabilityInpaint`, `stabilityOutpaint`, `stabilitySearchReplace`, `stabilityRecolor` and
`stabilityStyleTransfer` call retired tools: the API answers `410` without charging. Use
[`/v1/images/instruct-edit` or `/v1/images/extend`](/api/image-editing#instruction-edit-extend-and-variations)
instead. See [Image Editing](/api/image-editing).

## Video

Current video models are queued. `generateSeedance()` submits the job and polls until it finishes,
for every queued model, not only Seedance. Always pass `model`.

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const video = await client.generateSeedance({
  prompt: "A drone shot over a tropical beach at sunrise",
  model: "seedance-2-0-mini",
  duration: 5,
  resolution: "720p",
  aspect_ratio: "16:9",
  onProgress: (job) => console.log(job.status, job.progress),
});

console.log(video.video_url);
```

Options: `prompt`, `model`, `duration`, `resolution`, `aspect_ratio`, `generate_audio` (default
`false`), `image_url`, `last_frame_url`, `reference_images`, `reference_videos`,
`reference_audios`, `asset_ids`, `output_format`, `negative_prompt`, `seed`, `callback_url`,
`smart_ratio`, `smart_duration`, `pollInterval`, `maxWait` (default 30 minutes). With `reference_videos` the
seconds of the source clips are [charged as well](/api/video-generation#extend-an-existing-video). A failed job throws
`JobFailedError` and is refunded; `JobTimeoutError` means polling gave up while the job may still
finish.

`generateVideo()` in 1.10.0 polls only jobs whose status is `processing`, so for a queued model it
returns the submit response without a `video_url`. `waitForVideo()` returns the object you pass it.
`registerVideoAsset(imageUrl)` registers a portrait for Seedance.

## Audio

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const music = await client.generateMusic({ prompt: "calm piano, rainy evening", duration: 30 });
const sfx = await client.generateSfx({ prompt: "wooden door creaking", duration: 3 });
const speech = await client.generateSpeech({ text: "Hello from FOTOhub.", language: "en" });
const transcript = await client.transcribe({ audio_url: "https://example.com/call.mp3" });

console.log(music.audio_url, sfx.audio_url, speech.audio_url, transcript.text);
```

The 1.10.0 typing of `generateSpeech().model` lists only `"google"` and `"elevenlabs"`; omit it to
get the server default, or call the endpoint directly to pick another engine
([Music and Audio](/api/music-audio)).

## 3D

`generate3D()` returns the finished model on the same request for `fh-lite-3d` (from an image) and
`fh-text-3d` (from a prompt).

```typescript
import { readFileSync } from "node:fs";
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const mesh = await client.generate3D({
  mode: "image-to-3d",
  model: "fh-lite-3d",
  image: readFileSync("chair.png").toString("base64"),
  format: "glb",
});

const { url, file_id } = mesh as unknown as { url: string; file_id: string };
console.log(file_id, url); // signed URL, download it soon
```

`quality` sets the price of `fh-lite-3d`: `draft` and `standard` $0.160772, `high` $0.96463, `ultra` $1.87567.
`hunyuan-3d-3.6`, `hunyuan-3d-3.1` and `fh-fast-3d` are jobs: call their endpoint over HTTP and poll the
`poll_url` of the answer. See [Hunyuan 3D](/api/3d-generation#hunyuan-3d-3-1).

## Virtual try-on

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const job = await client.tryOn({
  personImageUrl: "https://example.com/person.jpg",
  garmentImageUrl: "https://example.com/jacket.jpg",
  category: "tops",
});

const done = await client.waitForTryOn(job.job_id, { maxWait: 300_000 });
console.log(done.images);
```

## Chat

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const reply = await client.chat({
  model: "gpt-5.6-terra",
  system: "You are a concise copywriter.",
  messages: [{ role: "user", content: "A tagline for a ceramic mug." }],
  max_tokens: 200,
});

console.log(reply.choices[0].message.content, reply.usage.total_tokens);
```

Pass `model` explicitly. `chatClaude()` is an older method name for
`/v1/ai/chat/claude`, which serves the same GPT models.

### Streaming

`chatStream()` throws `ValidationError` in 1.10.0. To stream, call the API with `fetch` and set
`stream: true`; see [Streaming](/guides/streaming).

### Gabriel and translation

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const plan = await client.gabrielClassify({ prompt: "make a poster for a jazz night", language: "en" });
const translated = await client.translate({ text: "Good morning", target_language: "pl" });
console.log(plan, translated);
```

## Billing

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const balance = await client.getBalance();
console.log(balance.wallet.balance_usd);

for (const model of await client.listModels("image")) console.log(model.id, model.request_price);
```

`getPricing()` returns the price table and `getTransactions({ page, type })` the history
(the rows are in `data`, not `transactions`; `pageSize` has no effect in 1.10.0, a page has 50 rows). `setOverageLimit(usd)` sets a monthly cap and needs a
key with write access.

`createTopup()`, `topupWallet()`, `getInvoices()`, `subscribeTier()` and `applyEnterprise()` need a
signed-in browser session and answer `401` to an API key. Use the
[Console](https://fotohub.app/console/wallet).

### Estimate Cost

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const estimate = (await client.estimateCost([
  { type: "generate_image", model: "seedream-5-0-260128", count: 10 },
])) as unknown as { total_usd: number; sufficient: boolean | null; priced: boolean };

// `sufficient` is null when it is not known: something has no price, or the balance could not be read
if (estimate.sufficient && estimate.priced) console.log(`OK: $${estimate.total_usd}`);
```

### Get Top-Up Packages

`getTopupPackages()` returns `{ packages: [...] }`, not the array the typing claims.

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const { packages } = (await client.getTopupPackages()) as unknown as {
  packages: Array<{ slug: string; amount_usd: number; bonus_usd: number; total_usd: number }>;
};
for (const p of packages) console.log(p.slug, p.amount_usd, p.total_usd);
```

## Webhooks

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const hook = await client.createWebhook({
  name: "prod",
  url: "https://example.com/webhooks/fotohub",
  events: ["generation.completed", "generation.failed"],
});
console.log(hook.secret); // shown on creation: store it

await client.testWebhook(hook.id);
await client.listWebhooks();
await client.getWebhookLogs(hook.id);
await client.deleteWebhook(hook.id);
```

Signature verification: [Webhooks](/guides/webhooks).

## Errors

All errors extend `FotoHubError` (`message`, `code`, `statusCode`, `details`).

| Class | When |
|---|---|
| `AuthenticationError` | 401 |
| `InsufficientCreditsError` | 402, the wallet cannot cover the call |
| `PermissionError` | 403 |
| `NotFoundError` | 404 |
| `ValidationError` | 422 |
| `RateLimitError` | 429 (`retryAfter` in seconds) |
| `ServerError` | 5xx |
| `TimeoutError`, `NetworkError` | the request did not complete |
| `JobFailedError`, `JobTimeoutError` | a polled job failed or ran out of time (`jobId`) |

Other statuses, including `400`, arrive as a plain `FotoHubError` with `statusCode` set.

```typescript
import { FotoHub, FotoHubError, InsufficientCreditsError, RateLimitError } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

try {
  await client.generateImage({ prompt: "a green apple" });
} catch (err) {
  if (err instanceof InsufficientCreditsError) console.error("Top up the wallet:", err.message);
  else if (err instanceof RateLimitError) console.error("Retry after", err.retryAfter);
  else if (err instanceof FotoHubError) console.error(err.statusCode, err.code, err.message);
  else throw err;
}
```

## Retries and idempotency

The client retries `408`, `429`, `5xx`, timeouts and network errors up to `maxRetries` times with
1s, 2s, 4s, 8s backoff. On guarded generation endpoints it sends one `X-Idempotency-Key` per call,
reused across those retries, so a retried call is charged once. No method lets you set the key
yourself; to make a call safe across process restarts, send the header with `fetch`.

A request that outlives `timeout` is aborted and retried. Raise `timeout` for slow synchronous work.

## Features without a method in 1.10.0

Delivery to your own bucket (`output`), characters, product shot, video and music editing, the video
timeline, Upscale Pro, IDA Q Image 2, chat tool calls and storage have no method here. Call the API
with `fetch`:

```typescript
async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`https://apis.fotohub.app${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

const image = await api<{ images: unknown[]; delivery?: unknown }>("/v1/ai/generate/image", {
  model: "seedream-5-0-260128",
  prompt: "a green apple",
  output: { bucket: "YOUR_BUCKET_ID", prefix: "renders/{model}/" },
});
console.log(image.delivery);
```

API pages: [Bucket delivery](/guides/bucket-delivery) · [Characters](/api/characters) ·
[Product Shot](/api/product-shot) · [Video Edit](/api/video-edit) · [Music Edit](/api/music-edit) ·
[Video Timeline](/api/video-timeline) · [Upscale Pro](/api/upscale-pro) · [IDA Q](/api/ida-q) ·
[Chat](/api/chat-llm) · [Storage](/api/storage)
