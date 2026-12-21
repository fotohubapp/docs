# TypeScript SDK

The official TypeScript / JavaScript client for the FOTOhub API: images, video, audio, 3D, chat
and billing through one package. This page documents **`fotohub` 1.14.3** for Node.js.

- One client class, `FotoHub`; every method returns a `Promise`.
- Typed options and results for every method, ESM and CommonJS builds.
- Retries with exponential backoff and an automatic idempotency key, so a retried call is charged once.
- Typed error classes for every error status.

Source: [github.com/fotohubapp/sdk-node](https://github.com/fotohubapp/sdk-node) ·
Package: [npmjs.com/package/fotohub](https://www.npmjs.com/package/fotohub)

::: warning npm is behind this page
`npm install fotohub` currently installs **1.10.0**. Everything marked *1.11+* to *1.14.3+* below (the video timeline, `characters`, `productShot`, `videoEdit`, `musicEdit`,
`upscalePro`, `aiVideo`, `generateIdaQ2`, chat tools, `output` / `getDelivery`,
`InsufficientFundsError` and the typed price and URL errors) ships to npm with the next release.
The 1.10.0 typings also predate the USD wallet fields (`cost_usd`, `spend`, `file_id`). Check what you have
with `npm ls fotohub`.
:::

## Installation

::: code-group

```bash [npm]
npm install fotohub
```

```bash [pnpm]
pnpm add fotohub
```

```bash [yarn]
yarn add fotohub
```

```bash [bun]
bun add fotohub
```

:::

Requires Node.js 18+ (or any runtime with a global `fetch`, such as Deno, Bun or Cloudflare
Workers). The package has no runtime dependencies.

## Authentication

Create an API key at [fotohub.app/settings/api](https://fotohub.app/settings/api) and pass it to
the constructor. The client does **not** read environment variables itself, and throws
`FotoHubError` (`missing_api_key`) when `apiKey` is empty:

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });
```

The key is sent as `Authorization: Bearer <key>`. Keep it on the server: never ship it in
browser bundles. `translate()`, `gabrielSuggest()`, `gabrielRecommend()` and `getTierCatalog()`
work without a key; everything else needs one.

## Client configuration

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({
  apiKey: process.env.FOTOHUB_API_KEY!,  // required
  baseUrl: "https://apis.fotohub.app",   // default
  timeout: 60_000,                       // milliseconds per HTTP request (default 60000)
  maxRetries: 3,                         // retries for transient failures (default 3)
  fetch: globalThis.fetch,               // custom fetch for tests, proxies or polyfills
});
```

| Option | Type | Default |
|---|---|---|
| `apiKey` | `string` | required |
| `baseUrl` | `string` | `"https://apis.fotohub.app"` |
| `timeout` | `number` (ms) | `60000` |
| `maxRetries` | `number` | `3` |
| `fetch` | `typeof fetch` | `globalThis.fetch` |

**Options are mostly `snake_case`.** The top-level generation methods forward their options to
the API as-is (`aspect_ratio`, `num_images`, `image_url`). The exceptions use `camelCase`:
`tryOn()`, the video timeline methods, the namespaces (`client.characters`, `client.upscalePro`,
...) and every polling option (`pollInterval`, `maxWait`).

## Images

### Generate

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const result = await client.generateImage({
  prompt: "Product shot of a ceramic mug on oak, soft daylight",
  model: "seedream-5-0-260128", // the default
  aspect_ratio: "4:3",
  image_size: "2K",             // "1K" | "1.5K" | "2K" | "3K" | "4K"; priced per tier
  num_images: 2,                // 1-8
  negative_prompt: "blurry, low quality",
  seed: 42,
});

for (const url of result.images) console.log(url); // string[]
console.log(result.cost_usd, result.billing);
```

`GenerateImageOptions`: `prompt`, `model`, `width`, `height`, `aspect_ratio`, `num_images`,
`image_size`, `negative_prompt`, `style`, `seed`, `output`. Prefer `aspect_ratio` over
`width` / `height`. You pay per image actually delivered. `client.listModels("image")` returns
the image models with prices.

### IDA Q (FOTOhub's own image models)

Both methods submit a job and poll it, so they return finished images:

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const q1 = await client.generateIdaQ({
  prompt: "Portrait in soft morning light",
  aspect_ratio: "4:3",
  image_size: "1.5K",
});

const q2 = await client.generateIdaQ2({ // 1.13+
  prompt: "A jazz night poster, bold typography",
  size_tier: "HD",      // "1K" | "HD" | "FULL"
  preset: "balanced",   // "fast" | "balanced" | "max"
  aspect_ratio: "4:5",
});
console.log(q1.images[0], q2.images[0]);
```

Their polling options are in **seconds**: `poll_interval_seconds` and `timeout_seconds`.
`generateIdaQ2` also takes `job_id`, the idempotency key (minted when omitted). See [IDA Q](/api/ida-q).

### Edit, background removal, upscale, analysis

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const edited = await client.editImage({
  image_url: "https://example.com/room.jpg",
  prompt: "Replace the sofa with a green velvet one",
  mode: "inpaint",
  mask_url: "https://example.com/sofa-mask.png",
});
const cutout = await client.removeBackground("https://example.com/shoe.jpg");
const bigger = await client.upscaleImage("https://example.com/shoe.jpg", 4);

const info = await client.analyzeImage({
  image_url: "https://example.com/shoe.jpg",
  features: ["labels", "objects", "colors"],
});
const better = await client.enhancePrompt("a mug on a table", "photographic"); // string
console.log(edited.images[0], cutout.images[0], bigger.images[0], info, better);
```

### Image tools (base64 in, base64 out)

```typescript
import { readFile } from "node:fs/promises";
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });
const imageB64 = (await readFile("photo.png")).toString("base64");

const tools = await client.listStabilityTools();
const up = await client.stabilityUpscale(imageB64, "fast");
const nobg = await client.stabilityRemoveBackground(imageB64);
const wider = await client.stabilityOutpaint(imageB64, { left: 256, right: 256 });
const swapped = await client.stabilitySearchReplace(imageB64, "red car", "blue bicycle");
const recolored = await client.stabilityRecolor(imageB64, "the jacket", "olive green");
console.log(tools.length, up, nobg, wider, swapped, recolored);
```

Also: `stabilityErase(image, mask)`, `stabilityInpaint(image, mask, prompt)`,
`stabilityStyleTransfer(image, reference)` and the generic `runStabilityTool(toolId, options)`.

## Video

### Generate a video

`generateVideo()` returns the finished video. Models that queue answer with a `job_id`, and the
method polls that job for you.

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY!, timeout: 600_000 });

const video = await client.generateVideo({
  prompt: "A drone shot over a tropical beach at sunrise",
  model: "veo-3.1-generate-001",
  duration: 8,
  aspect_ratio: "16:9",
  maxWait: 900_000,           // ms of polling for queued models
  onProgress: (r) => console.log(r.status, r.progress),
});
console.log(video.video_url, video.duration, video.cost_usd);

// Kling V3: mode picks the output ("standard" 720p, "pro" 1080p); 1.13+
const kling = await client.generateVideo({ prompt: "A fox in the snow", model: "kling-v3", mode: "pro", duration: 5 });
```

`duration` is snapped to a length the model renders (Veo 4/6/8 s, Kling 5/10 s) and billed as
snapped. A failed video throws and is refunded automatically. Seedance models use
`generateSeedance()`.

### Seedance (long clips, video editing)

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const clip = await client.generateSeedance({
  prompt: "A lone hiker crossing a snowfield, wind picking up, wide drone shot",
  model: "seedance-2-5",    // 4-30 s in one clip, 480p or 720p
  duration: 15,
  resolution: "720p",
  generate_audio: true,
});
console.log(clip.video_url, clip.cost_usd);

// Edit an existing clip; duration -1 keeps the source length
const edited = await client.generateSeedance({
  prompt: "Make it golden hour",
  reference_videos: ["https://example.com/clip.mp4"],
  duration: -1,
});

// Keep a face consistent across clips
const asset = await client.registerVideoAsset("https://example.com/face.jpg");
const sameFace = await client.generateSeedance({
  prompt: "The same woman walking through a night market",
  asset_ids: [asset.asset_id],
  duration: 10,
});
console.log(edited.video_url, sameFace.video_url);
```

### AI video jobs (`client.aiVideo`, 1.13+)

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const out = await client.aiVideo.generate({ prompt: "A lighthouse at dusk, waves rolling in" });
const jobId = (out.job as { id: string }).id;
const done = await client.aiVideo.waitForJob(jobId, { maxWait: 900_000 });
console.log(done.status, done.result);

await client.aiVideo.dub({ source: "https://example.com/talk.mp4", languages: ["de", "fr"], sourceLanguage: "en" });
```

Methods: `generate`, `avatar` (`consent` required), `dub` (up to 5 languages), `get`,
`waitForJob`. The namespaces return plain JSON objects typed as `Record<string, unknown>`;
narrow the fields you read. Fields: [AI Video](/api/ai-video).

### Video timeline (headless editing, 1.12+)

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const project = await client.createVideoProject({
  title: "Launch teaser",
  aspect: "9:16",
  media: [{ url: "https://example.com/a.mp4" }, { url: "https://example.com/b.mp4" }],
});
const job = await client.renderVideoProject(project.projectId, { format: "mp4", quality: "high" });
const rendered = await client.waitForVideoJob(job.jobId, { maxWaitMs: 1_800_000 });
console.log(rendered.outputUrl);
```

Also `getVideoProject`, `listVideoProjects`, `deleteVideoProject`, `applyVideoOps`,
`digestVideoProject`, `lintVideoProject`, `captureVideoProject`, `autoEditVideoProject`,
`applyVideoAutoEdit`, `getVideoJob`, `getVideoOpsCatalog`, `detectVideoScenes`,
`detectVideoSilence`, `detectVideoBeats`, `transcribeVideo`, `getVideoTranscription`.
Reference: [Video timeline](/api/video-timeline).

## Audio

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const track = await client.generateMusic({
  prompt: "Upbeat electronic track with heavy bass",
  duration: 30,
  genre: "electronic",
  instrumental: true,
});
const sfx = await client.generateSfx({ prompt: "Heavy wooden door slamming shut", duration: 5 });
const speech = await client.generateSpeech({ text: "Welcome to our store!", language: "en" });
const text = await client.transcribe({ audio_url: "https://example.com/interview.mp3" });
const pl = await client.translate({ text: "Hello, how are you?", target_language: "pl" });

console.log(track.audio_url, sfx, speech.audio_url, text, pl.translated_text);
```

### Music edits (`client.musicEdit`, 1.12+)

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const section = {
  sourcePath: "audio/<your-user-id>/song.flac",
  sourceDurationS: 184,
  startS: 62,
  endS: 84,
  instruction: "Make the chorus more energetic",
};
const quote = await client.musicEdit.quoteSection(section);
const started = await client.musicEdit.editSection(section);
const job = started.job as { job_id: string };
const done = await client.musicEdit.waitForJob(job.job_id);
console.log(quote.usd, done.result);
```

## 3D

`generate3D()` is synchronous and returns the finished mesh; `image` is base64.

```typescript
import { readFile } from "node:fs/promises";
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY!, timeout: 180_000 });

const mesh = await client.generate3D({
  mode: "image-to-3d",
  model: "fh-lite-3d",
  image: (await readFile("chair.png")).toString("base64"),
  format: "glb",
});
console.log(mesh.file_id, mesh.url); // url is signed for 2 hours

const fresh = await client.get3DStatus(mesh.file_id!); // free: a new signed url
const models = await client.list3DModels();
console.log(fresh.url, models.length);
```

`waitFor3D()` is kept for old code only: there is nothing to wait for.

## Virtual try-on

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const job = await client.tryOn({
  personImageUrl: "https://example.com/person.jpg",
  garmentImageUrl: "https://example.com/shirt.png",
  category: "tops",
});
const result = await client.waitForTryOn(job.job_id, { maxWait: 120_000 });
console.log(result.images?.[0]);
```

`garments` dresses a top and a bottom in one job. `getTryOnStatus(jobId)` reads a job once.

## Characters, Product Shot, Video Edit (1.12+)

| Namespace | Reference | Methods |
|---|---|---|
| `client.characters` | [Character Studio](/api/characters) | `config`, `quote`, `create`, `list`, `get`, `update`, `delete`, `regenerateSheet`, `resolve`, `quoteGeneration`, `generate`, `jobs`, `getJob`, `cancelJob`, `waitForJob` |
| `client.productShot` | [Product Shot](/api/product-shot) | `config`, `quote`, `create`, `listJobs`, `getJob`, `cancelJob`, `waitForJob`, `presets`, `createPreset`, `deletePreset` |
| `client.productShot.batches` | [Product Shot](/api/product-shot#batches) | `quote`, `create`, `list`, `get`, `items`, `cancel`, `retryFailed`, `resume`, `buildArchive`, `getArchive`, `wait` |
| `client.videoEdit` | [Video Edit by Chat](/api/video-edit) | `config`, `createSession`, `sessions`, `getSession`, `archiveSession`, `quote`, `edit`, `undo`, `revert`, `getTurn`, `cancelTurn`, `waitForTurn` |
| `client.musicEdit` | [Music Edits](/api/music-edit) | `config`, `quoteSection`, `editSection`, `quoteLyrics`, `editLyrics`, `quoteSoundtrack`, `soundtrack`, `jobs`, `getJob`, `cancelJob`, `waitForJob` |

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const created = await client.characters.create({ name: "Mia", source: "prompt", prompt: "Freckled barista, red beanie" });
await client.characters.waitForJob((created.job as { job_id: string }).job_id);

const cfg = await client.productShot.config();
const shot = await client.productShot.create({
  imagePath: "photos/<your-user-id>/shoe.jpg",
  presetId: "studio_white",
  consentUsProcessing: true, // cut-outs are made in the United States
  consentVersion: (cfg.residency as { consent_version: string }).consent_version,
});
const first = (shot.jobs as Array<{ job_id: string }>)[0];
const done = await client.productShot.waitForJob(first.job_id);

const session = (await client.videoEdit.createSession({
  sourcePath: "videos/<your-user-id>/clip.mp4", durationS: 12, width: 1920, height: 1080,
})).session as { id: string };
const turn = (await client.videoEdit.edit(session.id, { instruction: "Make the sky stormy", selection: [2, 6] }))
  .turn as { turn_id: string };
const edited = await client.videoEdit.waitForTurn(turn.turn_id);
console.log(done.result, edited.result);
```

Charged calls take `requestId` (minted when omitted and reused on the SDK's own retries).
Waiters throw `AiWaveJobError` (a `JobFailedError`) when a job failed or was cancelled, and
`JobTimeoutError` when `maxWait` passes; the job keeps running.

## Upscale Pro (1.13+)

```typescript
import { FotoHub, PriceChangedError } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const img = await client.upscalePro.image({ imageUrl: "https://example.com/photo.jpg", scale: 4 });

const quote = await client.upscalePro.quote({ kind: "video", width: 1280, height: 720, fps: 30, seconds: 18 });
try {
  const started = await client.upscalePro.video({
    videoUrl: "https://example.com/clip.mp4",
    quoteCredits: quote.credits as number | null,
  });
  const done = await client.upscalePro.waitForJob(started.job_id as string);
  console.log(img, done.result);
} catch (e) {
  if (e instanceof PriceChangedError) console.log(e.quotedCredits, e.currentCredits, e.billedSeconds);
  else throw e;
}
```

`image` / `video` are not repeated after a 5xx, a timeout or a network failure (those routes take
no idempotency key): check `client.upscalePro.jobs({ active: true })` before starting again.

## Chat

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const response = await client.chat({
  messages: [
    { role: "system", content: "You are a concise product copywriter." },
    { role: "user", content: "Write a tagline for a ceramic mug." },
  ],
  model: "gpt-5.6-terra",
  temperature: 0.7,
  max_tokens: 200,
});
console.log(response.choices[0].message.content, response.cost_usd);
```

Models: `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna` (cheapest), `gpt-5.4`, `gpt-5.4-mini`;
`client.listModels("text")` is the live list. Retired ids return `400 model_not_available`.

### Streaming

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const stream = await client.chatStream({
  messages: [{ role: "user", content: "Write a haiku about the sea." }],
  model: "gpt-5.6-luna",
});
for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta.content ?? "");
}
// or: const text = await stream.toText();
```

Use `chatStream()` for streaming, not `chat({ stream: true })`. A final chunk with empty
`choices` carries `usage`.

### Tool calls (1.14+)

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const res = await client.chat({
  messages: [{ role: "user", content: "Weather in Warsaw?" }],
  tools: [{
    type: "function",
    function: {
      name: "get_weather",
      description: "Current weather for a city",
      parameters: { type: "object", properties: { city: { type: "string" } } },
    },
  }],
  tool_choice: "auto",
});
if (res.choices[0].finish_reason === "tool_calls") console.log(res.choices[0].message.tool_calls);
```

### OpenAI SDK compatibility

```typescript
import OpenAI from "openai";

const oai = new OpenAI({ apiKey: process.env.FOTOHUB_API_KEY, baseURL: "https://apis.fotohub.app/v1/ai" });
const reply = await oai.chat.completions.create({
  model: "gpt-5.6-luna",
  messages: [{ role: "user", content: "Hello" }],
});
console.log(reply.choices[0].message.content);
```

### Gabriel (routing)

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const decision = await client.gabrielClassify({ prompt: "I want a logo for my coffee shop", language: "en" });
const suggestions = await client.gabrielSuggest({ partial: "make me a log", tab: "image" });
const ideas = await client.gabrielRecommend({ credits_remaining: 40 });
console.log(decision, suggestions, ideas);
```

## Jobs and polling

Polling options are in **milliseconds**, except on the IDA Q methods (seconds, see above).

| Operation | Wait with | Options |
|---|---|---|
| Video (queued models), Seedance | built into `generateVideo()` / `generateSeedance()` | `pollInterval`, `maxWait`, `onProgress` |
| IDA Q 1.0 / Image 2 | built into `generateIdaQ()` / `generateIdaQ2()` | `poll_interval_seconds`, `timeout_seconds` |
| Try-on | `waitForTryOn(jobId, options)` | `pollInterval`, `maxWait`, `onProgress` |
| Timeline render, capture, auto-edit | `waitForVideoJob(jobId, options)` | `intervalMs`, `maxWaitMs`, `onProgress` |
| Namespaces (`aiVideo`, `upscalePro`, `characters`, `productShot`, `musicEdit`) | `waitForJob(jobId, options)` | `pollInterval`, `maxWait`, `onProgress` |
| Video Edit / Product Shot batches | `waitForTurn(turnId, options)` / `batches.wait(batchId, options)` | `pollInterval`, `maxWait`, `onProgress` |

A wait that runs out throws `JobTimeoutError` (with `jobId`); the job is not cancelled.

## Deliver a Generation to Your Bucket (1.14.2+)

Since **1.14.2**, `generateImage`, `generateIdaQ`, `generateIdaQ2`, `editImage`,
`generateVideo`, `generateSeedance`, `generateMusic`, `generateSfx`, `generateSpeech` and
`tryOn` take `output`. The file is also written to one of your S3-compatible FOTOhub buckets;
the result URL keeps working.

```typescript
import { FotoHub, type OutputTarget } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const output: OutputTarget = {
  bucket: "acme",                                       // bucket id or alias, your own only
  prefix: "renders/{model}/{YYYY}-{MM}/{job_id}.{ext}", // path template, optional
};
const result = await client.generateImage({
  prompt: "Product shot of a ceramic mug on oak, soft daylight",
  model: "seedream-5-0-260128",
  output, // or output: "acme"
});

console.log(result.delivery?.keys, result.delivery?.status); // "pending" at first
const d = await client.getDelivery(result.delivery!.id!);
if (d.status === "failed") console.warn(d.error_code, d.refunded, d.result_urls);
```

An `output` without a bucket throws `ValidationError` (`invalid_output`) before any request.
`delivery` carries `id`, `job_id`, `kind`, `routed_by`, `destination_id`, `bucket`, `region`,
`keys`, `status` (`pending` / `delivered` / `failed`), `error_code`, `error`, `refunded` and
`attempts`; `getDelivery()` adds `created_at`, `updated_at` and `result_urls`. A failed delivery
refunds the generation charge (`refunded: false` means support refunds it manually) and sends a
`delivery.failed` webhook. Path tokens and error codes:
[Delivery to your bucket](/guides/bucket-delivery).

## S3-compatible storage

The SDK has **no storage helpers**: call `/v1/storage/s3/*` with `fetch` and the same API key.

```typescript
import { readFile } from "node:fs/promises";

const api = "https://apis.fotohub.app/v1/storage/s3";
const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
};

const buckets: Array<{ id: string }> = await (await fetch(`${api}/buckets`, { headers })).json();

const up: { url: string; headers: Record<string, string> } = await (
  await fetch(`${api}/buckets/${buckets[0].id}/objects/presign-upload`, {
    method: "POST",
    headers,
    body: JSON.stringify({ key: "images/photo.jpg", content_type: "image/jpeg", expires_in: 3600 }),
  })
).json();

await fetch(up.url, { method: "PUT", headers: up.headers, body: await readFile("photo.jpg") });
```

`presign-upload` and `presign-download` return `url`, `method`, `key` and `expires_in` (at most
3600 seconds); uploads add the `headers` to send. Everything else: [Storage](/api/storage).

## Billing

The API is billed from a prepaid USD wallet.

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const balance = await client.getBalance();
console.log(balance.wallet, balance.spend);

await client.setOverageLimit(200);          // hard monthly cap in USD, 0 disables
const checkout = await client.topupWallet(40, "pln"); // pay in PLN, wallet stays in USD
console.log(checkout);
```

### Estimate Cost

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const estimate = await client.estimateCost([
  { type: "generate_image", model: "seedream-5-0-260128", count: 10 },
]);
console.log(estimate.total_usd, estimate.sufficient, estimate.breakdown);
```

Read `sufficient` (can the wallet cover it) rather than comparing numbers yourself. An operation
without a published rate comes back `priced: false` and is left out of `total_usd`.

### Get Top-Up Packages

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

for (const pkg of await client.getTopupPackages()) {
  console.log(pkg.slug, pkg.amount_usd, pkg.bonus_usd, pkg.total_usd);
}
const session = await client.createTopup("topup-100");
console.log(session);
```

Read `amount_usd`, never the number in the slug. Other billing methods: `getWallet`,
`getCredits`, `getPricing`, `getPlans`, `listModels`, `getTransactions`, `getInvoices`,
`getTierCatalog`, `getCurrentTier`, `compareTiers`, `subscribeTier`, `applyEnterprise`.

## Pagination

There is no auto-paginating iterator. `getTransactions({ page, pageSize, type })` returns
`{ data, page, page_size }`; a short page is the last one.

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

for (let page = 1; ; page++) {
  const batch = await client.getTransactions({ page, pageSize: 100 });
  for (const tx of batch.data) console.log(tx.id);
  if (batch.data.length < 100) break;
}
```

The namespace list methods take a `limit` (newest first); `productShot.batches.items` also
takes `offset`.

## Webhooks

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const hook = await client.createWebhook({
  name: "Production",
  url: "https://example.com/webhooks/fotohub",
  events: ["generation.completed", "generation.failed", "delivery.failed"],
});
console.log(hook.id, hook.secret);
await client.testWebhook(hook.id);
console.log(await client.getWebhookLogs(hook.id));

// X-FotoHub-Signature = HMAC-SHA256 hex of the raw body, no "sha256=" prefix
export function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
```

Also `listWebhooks()`, `updateWebhook(id, options)`, `deleteWebhook(id)`. Events and payloads:
[Webhooks](/api/webhooks).

## Errors

Every error extends `FotoHubError` (`code`, `statusCode`, `details`, `message`).

| Class | Thrown on | Extra properties |
|---|---|---|
| `AuthenticationError` | 401 | |
| `InsufficientFundsError` (1.11+) | 402, or 403 with `code === "payment-required"` (empty wallet, no API entitlement; 1.14.3+). A subclass of `PermissionError` | `requiredUsd`, `balanceUsd`, `shortfallUsd`, `topupUrl`, `operation` |
| `PermissionError` | 403 | |
| `NotFoundError` | 404 | |
| `ValidationError` | 400, 422 | `fieldErrors` |
| `UrlBlockedError` (a `ValidationError`, 1.13+) | 400 `url_blocked` | `field`, `charged` |
| `RateLimitError` | 429 | `retryAfter` (seconds, from a seconds or HTTP-date `Retry-After`) |
| `ServerError` | 5xx | |
| `PricingNotConfiguredError` (a `ServerError`, 1.13+) | 503 / 424 `PRICING_NOT_CONFIGURED`; not retried | |
| `PriceChangedError` (1.13+) | 409 `price_changed`; nothing charged | `quotedCredits`, `currentCredits`, `billedSeconds` |
| `SaveConflictError` | 409 `save-conflict` on timeline edits | `currentSaveRev` |
| `TimeoutError` | A request exceeded `timeout` | |
| `NetworkError` | `fetch` failed | `cause` |
| `JobFailedError` / `AiWaveJobError` | A polled job failed or was cancelled | `jobId` |
| `JobTimeoutError` | A wait exceeded `maxWait` | `jobId` |

`InsufficientCreditsError` is a deprecated alias of `InsufficientFundsError`.

```typescript
import {
  AuthenticationError,
  FotoHub,
  FotoHubError,
  InsufficientFundsError,
  RateLimitError,
  ValidationError,
} from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

try {
  await client.generateImage({ prompt: "Sunset over the fjords", model: "seedream-5-0-260128" });
} catch (e) {
  if (e instanceof InsufficientFundsError) console.error(`Need $${e.requiredUsd}; top up at ${e.topupUrl}`);
  else if (e instanceof RateLimitError) console.error(`Retry in ${e.retryAfter}s`);
  else if (e instanceof AuthenticationError) console.error("Invalid or revoked API key");
  else if (e instanceof ValidationError) console.error(e.message, e.fieldErrors);
  else if (e instanceof FotoHubError) console.error(e.statusCode, e.code, e.message);
  else throw e;
}
```

## Retries and idempotency

Each call is retried up to `maxRetries` times with backoff of 1 s, 2 s, 4 s (capped at 8 s). Since 1.14.3 a `Retry-After` header on a retried 429 or 503 (seconds or an HTTP date) is honoured: the SDK waits the longer of the backoff and the header, at most 60 s.

| Condition | Retried |
|---|---|
| 429 | Yes, except `DAILY_LIMIT` and `TOO_MANY_ACTIVE` |
| 408, network errors, timeouts | Yes |
| 5xx | Yes, except 503 `PRICING_NOT_CONFIGURED` / `MODEL_DISABLED` |
| 409 while your own earlier attempt with the same idempotency key is still running | Yes |
| Other 4xx | No |
| `upscalePro.image` / `upscalePro.video` after a 5xx, timeout or network failure | No |

Every request that can charge you carries an `X-Idempotency-Key`; all retries of one call reuse
it, so the API replays the first result instead of charging again. Two separate calls get two
keys. To make a retry safe across process restarts, pass your own stable id:
`requestId` on the namespaces, `job_id` on `generateIdaQ2`, `idempotencyKey` on the video
timeline methods, or call the endpoint with `fetch` and your own `X-Idempotency-Key` header.
`chatStream()` is never keyed.

`new FotoHub({ apiKey, maxRetries: 0 })` turns retries off.

## Timeouts

- **`timeout`** on the client limits each HTTP request, in milliseconds (default 60 000). Video
  and 3D can hold a request open for minutes: raise it.
- **`maxWait`** (or `maxWaitMs`, `timeout_seconds`) limits how long a waiting method polls.

Running out throws `TimeoutError` or `JobTimeoutError`; the job is not cancelled.

## Method reference

| Area | Methods |
|---|---|
| Images | `generateImage`, `generateIdaQ`, `generateIdaQ2`, `editImage`, `removeBackground`, `upscaleImage`, `analyzeImage`, `enhancePrompt` |
| Image tools | `listStabilityTools`, `runStabilityTool`, `stabilityUpscale`, `stabilityRemoveBackground`, `stabilityErase`, `stabilityInpaint`, `stabilityOutpaint`, `stabilitySearchReplace`, `stabilityRecolor`, `stabilityStyleTransfer` |
| Video | `generateVideo`, `generateSeedance`, `registerVideoAsset`, `waitForVideo` (deprecated) |
| Video timeline | `createVideoProject`, `getVideoProject`, `listVideoProjects`, `deleteVideoProject`, `applyVideoOps`, `digestVideoProject`, `lintVideoProject`, `captureVideoProject`, `renderVideoProject`, `autoEditVideoProject`, `applyVideoAutoEdit`, `getVideoJob`, `waitForVideoJob`, `getVideoOpsCatalog`, `detectVideoScenes`, `detectVideoSilence`, `detectVideoBeats`, `transcribeVideo`, `getVideoTranscription` |
| Audio and text | `generateMusic`, `generateSfx`, `generateSpeech`, `transcribe`, `translate` |
| 3D | `generate3D`, `get3DStatus`, `list3DModels`, `waitFor3D` (deprecated) |
| Try-on | `tryOn`, `getTryOnStatus`, `waitForTryOn` |
| Chat and routing | `chat`, `chatStream`, `gabrielClassify`, `gabrielSuggest`, `gabrielRecommend` |
| Delivery | `getDelivery` |
| Billing | `getBalance`, `getWallet`, `getCredits`, `getPricing`, `getPlans`, `listModels`, `estimateCost`, `getTopupPackages`, `getTopupPackageList`, `createTopup`, `topupWallet`, `getTransactions`, `getInvoices`, `setOverageLimit`, `getTierCatalog`, `getCurrentTier`, `compareTiers`, `subscribeTier`, `applyEnterprise` |
| Webhooks | `listWebhooks`, `createWebhook`, `updateWebhook`, `deleteWebhook`, `testWebhook`, `getWebhookLogs` |
| Namespaces | `characters`, `productShot` (with `productShot.batches`), `videoEdit`, `musicEdit`, `upscalePro`, `aiVideo` |

## Changelog

| Version | Changes | On npm |
|---|---|---|
| 1.14.3 (December 2026) | A 403 `payment-required` raises `InsufficientFundsError`; `Retry-After` honoured on 429 / 503; typed `VideoAnalysisResult` and `VideoProjectDigest` | not yet |
| 1.14.2 (December 2026) | `output`, `OutputTarget`, `Delivery` / `DeliveryRecord`, `getDelivery()` | not yet |
| 1.14.0 | Chat `tools` / `tool_choice`, GPT-5.6 model ids | not yet |
| 1.13.0 (October 2026) | `upscalePro`, `aiVideo`, `generateIdaQ2`, `generateVideo({ mode })`, `PriceChangedError`, `UrlBlockedError`, `PricingNotConfiguredError` | not yet |
| 1.12.0 | `characters`, `productShot`, `videoEdit`, `musicEdit`, video timeline methods | not yet |
| 1.11.0 | Prepaid USD wallet contract, `InsufficientFundsError` | not yet |
| 1.10.0 | Automatic `X-Idempotency-Key` on charged requests | yes (current) |

Full history: [GitHub](https://github.com/fotohubapp/sdk-node/commits/main).
