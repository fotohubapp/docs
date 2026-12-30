# Image Editing

Edit existing photos: change an area, replace a background, remove objects, upscale. Requests take an image URL
and are billed in USD from your prepaid wallet.

| You want to | Use |
|-------------|-----|
| Describe an edit in words | [`POST /v1/ai/edit/image`](#endpoint) |
| Instruction edit, extend the canvas, variations | [`/v1/images/instruct-edit`, `/extend`, `/variations`](#instruction-edit-extend-and-variations) |
| Cut out, erase or upscale a picture | [`/stability/*` tools](#image-studio-stability-ai-tools) |
| Split a picture into layers | [`/v1/images/layers`](#split-into-layers) |

## Endpoint

```
POST https://apis.fotohub.app/v1/ai/edit/image
```

The request is synchronous. The model is always `gpt-image-2.5-flare`; a `model` field is ignored.

## Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `image_url` | string | required | Public `https` URL of the source image |
| `prompt` | string | required | What to change |
| `mode` | string | `inpaint` | `inpaint`, `outpaint`, `bgswap`, `remove` |
| `mask_url` | string | | Black and white PNG; white marks the area to edit |
| `quality` | string | `medium` | `low`, `medium`, `high`. Sets the price |
| `output` | object | | [Deliver to your own bucket](/guides/bucket-delivery) |

## Edit Modes

The mode adds an instruction to your prompt:

- `inpaint`: change only the selected area and keep the rest.
- `outpaint`: continue the scene beyond its borders. The output keeps about the size of the source; to make a
  larger canvas use [`/v1/images/extend`](#extend).
- `bgswap`: replace the background and keep the subject. Put the new background in `prompt`.
- `remove`: remove the object you name and fill the area.

There is no upscale mode here; use [`/stability/fast-upscale`](#image-studio-stability-ai-tools) or
[Upscale Pro](/api/upscale-pro).

## Pricing

| `quality` | USD per edit |
|-----------|-------------:|
| `low` | 0.015644 |
| `medium` | 0.023663 |
| `high` | 0.067124 |

A failed edit is refunded.

## Response Format

```json
{
  "mode": "bgswap",
  "model": "gpt-image-2.5-flare",
  "cost_usd": 0.023663,
  "currency": "USD",
  "billing": { "method": "wallet", "cost_usd": 0.023663, "balance_usd": 24.25, "currency": "USD" },
  "images": [ { "id": "...", "url": "https://s1.fotohub.app/storage/v1/object/sign/..." } ]
}
```

The link in `images[].url` expires, so download the file.

## Code Examples

::: code-group

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/edit/image" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "image_url": "https://example.com/product.jpg",
    "prompt": "clean white studio background with a soft shadow",
    "mode": "bgswap"
  }'
```

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

result = client.edit_image(
    image_url="https://example.com/product.jpg",
    prompt="clean white studio background with a soft shadow",
    mode="bgswap",
)
print(result["images"][0]["url"], result["cost_usd"])
```

```typescript [TypeScript]
// The 1.10.0 editImage() type has no "remove" mode or `quality`; fetch sends both.
const res = await fetch("https://apis.fotohub.app/v1/ai/edit/image", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    image_url: "https://example.com/street.jpg",
    prompt: "the parked red car",
    mode: "remove",
    quality: "high",
  }),
});
const data = await res.json();
console.log(data.images[0].url);
```

:::

### Inpaint with a mask

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")
result = client.edit_image(
    image_url="https://example.com/room.jpg",
    prompt="a green velvet armchair",
    mode="inpaint",
    mask_url="https://example.com/room-mask.png",
)
```

Make the mask the same shape as the image: white where the edit goes, black everywhere else.

## Error Responses

| Status | When | Charged? |
|--------|------|----------|
| 400 | Missing `image_url`, unknown `mode` or `quality`, unreadable image or mask | No |
| 400 `model_not_available` | The model is switched off | No |
| 402 `insufficient_funds` | The wallet cannot cover the edit | No |
| 500 / 502 / 504 | The edit failed | Refunded |

See [Errors](/api/errors).

## Image tools (`/stability/*`) {#image-studio-stability-ai-tools}

Five tools run on FOTOhub GPU servers, which can be in the United States. The URL path keeps its old name.

| Tool ID | What it does | USD | Needs |
|---------|--------------|----:|-------|
| `fast-upscale` | Upscale (`variant`: `x2`, `x4`, `general`) | 0.160772 | image (base64 or URL) |
| `creative-upscale` | Upscale x4 | 0.160772 | image (base64) |
| `conservative-upscale` | Gentler upscale | 0.160772 | image (base64) |
| `remove-background` | Transparent cut-out | 0.107181 | image (base64) |
| `erase-object` | Erase the masked area | 0.214362 | image and mask (base64) |

Eight former tools are retired. They answer `410`, name the replacement and charge nothing:

| Retired tool | Use instead |
|--------------|-------------|
| `inpaint` | [`POST /v1/images/instruct-edit`](#instruction-edit-extend-and-variations) with `mask_url` |
| `outpaint` | [`POST /v1/images/extend`](#extend) |
| `search-replace`, `control-sketch`, `control-structure` | `POST /v1/images/instruct-edit` |
| `search-recolor` | `POST /v1/images/instruct-edit` with `preset: "recolor"` |
| `style-transfer`, `style-guide` | `POST /v1/images/instruct-edit` with `preset: "style_transfer"` |

`GET /stability/tools` returns the live tools with `price_usd`, and the retired ones with their replacement.

```
POST https://apis.fotohub.app/stability/{tool_id}
```

The response is `{ "image": "<base64 PNG>", "tool": "...", "cost_usd": ..., "billing": {...} }`. An image above
9.4 MP or below 4,096 pixels is refused with `400` before any charge (`fast-upscale` also accepts a URL).

::: code-group

```bash [cURL]
curl -X POST "https://apis.fotohub.app/stability/remove-background" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"image\": \"$(base64 -w0 product.jpg)\"}" | jq -r '.image' | base64 -d > cutout.png
```

```python [Python]
import base64
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

with open("product.jpg", "rb") as f:
    image_b64 = base64.b64encode(f.read()).decode()

result = client.stability_run("remove-background", image_b64)
with open("cutout.png", "wb") as f:
    f.write(base64.b64decode(result["image"]))
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";
import { readFileSync, writeFileSync } from "fs";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const result = await client.runStabilityTool("remove-background", {
  image: readFileSync("product.jpg").toString("base64"),
});
writeFileSync("cutout.png", Buffer.from(result.image, "base64"));
```

:::

## Rate Limits

The limit is a property of the **API key**, not of a plan: each key carries its own
`rate_limit_per_minute`, default **60**, adjustable up to **600** in
[the console](https://fotohub.app/console/keys). Mint a second key with a lower
limit if you want a batch job that cannot starve your production traffic.

Rate limit headers come back on every response:
- `X-RateLimit-Limit` — the key's requests per minute
- `X-RateLimit-Remaining` — requests left in the current 60s window
- `X-RateLimit-Reset` — when the window resets (unix timestamp)

Exceeding it returns `429` with `Retry-After: 60` and
`{"detail": {"error": "rate_limit_exceeded", "scope": "api_key", ...}}`. A `429`
is refused before billing, so nothing is charged.

---

## Instruction Edit, Extend and Variations

Three FOTOhub AI edits that run as **asynchronous jobs**: the start answers `202` with a job, you poll it, and the result is one or more PNG images. Each job is charged once when it is accepted and refunded automatically if it fails or times out (and, while it is queued, if you cancel it).

| Method | Path | Charged | Description |
|--------|------|---------|-------------|
| POST | `/v1/images/instruct-edit` | **yes** | Edit by instruction: change something, recolor, or apply a style |
| POST | `/v1/images/extend` | **yes** | Extend the image beyond its edges (outpaint) |
| POST | `/v1/images/variations` | **yes, per variation** | New takes on an image: same subject and style, fresh composition |
| GET | `/v1/images/edit-jobs` | no | Your recent edit jobs, newest first |
| GET | `/v1/images/edit-jobs/{job_id}` | no | Status; `result` once it succeeded |
| POST | `/v1/images/edit-jobs/{job_id}/cancel` | no | Cancel a job; refunded once |

**Authentication:** API key (or a dashboard session).
**Where it runs:** these edits are processed by FOTOhub AI on Google Cloud in the **United States**; every job says `processing_region: "us"`.
**Inputs:** every image is a public `https://` URL or `data:image/...;base64,...`, at most 25 MB and at most 16,777,216 pixels in area (4096 x 4096; a 2048 x 8192 image fits), each side at least 16 px.

### Pricing

Prices are not hard-coded in this page: the current USD wallet rates are listed by [`GET /v1/pricing`](/api/billing), and the charge of a started job is in its response (`cost_usd`, `billing`). Each of these is priced separately:

| Edit | Unit |
|------|------|
| Instruction edit, `mode: "fast"`, output up to 1024 px | per edit |
| Instruction edit, `mode: "fast"`, output above 1024 px (up to 1536 px) | per edit (higher rate) |
| Instruction edit, `mode: "quality"` (output up to 1024 px; Professional plan and above) | per edit |
| Extend | per edit |
| Variations | per variation (`count`) |

### Instruction edit

```
POST /v1/images/instruct-edit
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `image_url` | string | required | The image to edit |
| `prompt` | string | `""` | What to change (`edit`), the new colours (`recolor`) or a style name (`style_transfer`). At most 2000 characters. Required for `edit` and `recolor` |
| `preset` | `"edit"` \| `"recolor"` \| `"style_transfer"` | `"edit"` | `style_transfer` needs a `reference_url` or a style name in `prompt` |
| `reference_url` | string | none | A second image: the style reference for `style_transfer` |
| `mask_url` | string | none | A mask, white = edit here. With a mask, everything outside the selection stays exactly the source. It must have the image's aspect ratio (it is scaled to the image's size); an RGBA mask with transparency uses its alpha channel |
| `mode` | `"fast"` \| `"quality"` | `"fast"` | `fast` (about 45 s) or `quality` (about 6 min, full model; Professional plan and above, otherwise `403 plan_required`) |
| `seed` | integer | none | `0` to `2147483647` |
| `client_ref` | object | none | Your own context, echoed back in the job. At most 2 KB as JSON |

The output is never upscaled: its long side is at most 1536 px with `fast` and 1024 px with `quality`. A style reference needs an output of at most 1024 px (`422` otherwise: use a smaller image or no reference).

The start response is `202` with `job_id`, `kind: "instruct"`, `status: "queued"`, `mode`, `estimate_s`, `eta_s`, `poll_url`, `processing_region: "us"`, `queue_position` (when queued behind others) and the charge fields. Only this `202` carries `poll_url` (a relative path, `/v1/images/edit-jobs/{job_id}`); the job read back has no `poll_url` and no charge fields, so keep the URL or build it from `job_id`. A queued instruction edit can be cancelled and refunded; **once it is running it cannot be stopped** and it will finish: cancel answers `409` with `reason: "already_running"`.

::: code-group

```bash [cURL]
curl https://apis.fotohub.app/v1/images/instruct-edit \
  -H "Authorization: Bearer fh_live_your_api_key" -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/car.jpg", "preset": "recolor", "prompt": "deep metallic red"}'
```

```python [Python]
import os, time, requests

API = "https://apis.fotohub.app"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

job = requests.post(f"{API}/v1/images/instruct-edit", headers=H, json={
    "image_url": "https://example.com/car.jpg", "preset": "recolor", "prompt": "deep metallic red",
}, timeout=60).json()
poll_url = f"{API}{job['poll_url']}"  # only the 202 carries poll_url; keep it
while job["status"] in ("queued", "running"):
    time.sleep(5)
    job = requests.get(poll_url, headers=H, timeout=30).json()
if job["status"] == "succeeded":
    print([img["url"] for img in job["result"]["images"]])
else:
    print(job["error_code"], job["error"], "refunded:", job["refunded"])
```

```typescript [TypeScript]
const API = "https://apis.fotohub.app";
const H = { Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`, "Content-Type": "application/json" };

let job: any = await (await fetch(`${API}/v1/images/instruct-edit`, {
  method: "POST", headers: H,
  body: JSON.stringify({ image_url: "https://example.com/car.jpg", preset: "recolor", prompt: "deep metallic red" }),
})).json();
const pollUrl = `${API}${job.poll_url}`; // only the 202 carries poll_url; keep it
while (job.status === "queued" || job.status === "running") {
  await new Promise((r) => setTimeout(r, 5000));
  job = await (await fetch(pollUrl, { headers: H })).json();
}
console.log(job.status, job.result?.images?.map((i: any) => i.url));
```

:::

### Extend

```
POST /v1/images/extend
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `image_url` | string | required | The image to extend |
| `left`, `top`, `right`, `bottom` | integer | none | Pixels to add on each side, `0`-`2048`. At least one above 0 |
| `canvas` | object | none | Instead of margins: the new canvas, `{"width", "height"}` (16-12288 each) |
| `offset` | object | none | With `canvas`: where the image's top-left corner sits, `{"x", "y"}` (>= 0). The image must lie inside the canvas |
| `prompt` | string | `""` | Optional description of what the new area shows, at most 800 characters |
| `seed` | integer | none | `0` to `2147483647` |
| `client_ref` | object | none | Echoed back in the job. At most 2 KB as JSON |

Send either margins or `canvas` + `offset`, not both. Each side may grow by at most 2048 px, and the extended canvas may not exceed 37,748,736 pixels in area (6144 x 6144; the limit is width x height, not each side), otherwise `422`. One charge per request; when the primary extend engine is busy or failing, the same job continues on the instruction editor at no extra cost and its result says `fallback: true`.

### Variations

```
POST /v1/images/variations
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `image_url` | string | required | The image to vary |
| `count` | integer | `1` | `1`-`4` variations, each charged |
| `prompt` | string | `""` | Optional direction, at most 2000 characters |
| `seed` | integer | none | `0` to `2147483647` |
| `client_ref` | object | none | Echoed back in the job. At most 2 KB as JSON |

The variations keep the source's aspect ratio at about 1024 px on the long side (both sides rounded to multiples of 16). If any of them fails, the whole job is refunded.

### The job

```jsonc
{
  "job_id": "1d2e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6",
  "kind": "extend",               // instruct | extend | variations
  "status": "succeeded",          // queued | running | succeeded | failed | cancelled
  "mode": "fast",
  "estimate_s": 40,
  "eta_s": null,                  // left while active
  "created_at": "...", "started_at": "...", "finished_at": "...",
  "client_ref": null,
  "processing_region": "us",
  "result": {
    "images": [{"url": "https://...png", "path": "...", "width": 2048, "height": 1024}],
    "count": 1,
    "canvas": {"width": 2048, "height": 1024},     // extend only
    "margins": {"left": 512, "top": 0, "right": 512, "bottom": 0},
    "fallback": false
  }
}
```

- An instruction edit's `result` is `{"images": [{"url", "width", "height"}], "count", "source_size"}`; while it is queued the job also has `queue_position`.
- A failed or cancelled job has `error_code` (`engine_busy`, `engine_failed`, `engine_rejected`, `timeout`, `lost`, `storage`, `interrupted`, `cancelled`), `error` and `refunded`. An instruction edit refused by the content review fails with `engine_rejected`.
- `GET /v1/images/edit-jobs` returns `{"jobs": [...]}`, newest first. Query: `active=true` (unfinished only), `kind` (`instruct`, `extend` or `variations`; anything else is `422`), `limit` (1-50, default 20).
- Cancel of a job that cannot be cancelled answers `409 {"detail": {"error": "not_cancellable", "status": "...", "message": "..."}}` (plus `reason` for an instruction edit: `already_running` or `not_cancellable`). An unknown id, or a job of another account: `404 {"detail": "Job not found"}`.

### Errors

These routes answer a plain message in `detail`, which ends with "Your wallet was not charged for this request." when nothing was charged, for example `{"detail": "The image is larger than 4096 x 4096 pixels. Your wallet was not charged for this request."}`.

| Status | When |
|--------|------|
| 400 | An image could not be fetched, is not valid base64, is not readable, or is over the 4096 x 4096 px area limit; `url_blocked` for a URL that is not a public https URL (see [URL refused](/api/errors#url-refused-400)) |
| 402 | Not enough wallet balance: `{"detail": {"error": "insufficient_funds", "message", "currency": "USD", "charged": false, "topup_url"}}` |
| 403 | Not released to your account (`{"detail": {"error": "feature_disabled", "flag": "<feature id>"}}`), or a tier your plan does not include (`plan_required`, or "Your plan does not include this edit tier") |
| 409 | Cancel of a running or finished job (`not_cancellable`) |
| 413 | An image over 25 MB, or an input too large for a masked edit |
| 422 | Missing `prompt`, an empty mask, a mask of another aspect ratio, an image under 16 px, margins or canvas out of range, more than 4 variations, a request over the engine's budget, "These edit settings are not offered", "This edit is too long for one run; use a smaller image" |
| 429 | The engine is busy (`Retry-After`), you already have the maximum number of active edit jobs, or the daily limit of the tier is used up |
| 503 | The edit service or storage is temporarily unavailable (`Retry-After`) |

---

## Split into Layers

```
POST /v1/images/layers
```

Splits an image into **3 to 8 editable RGBA layers**, back to front, as an asynchronous job. It is charged once when accepted, refunded automatically if the split fails or times out, and refunded if you cancel it while it is still queued. Processed by FOTOhub AI on Google Cloud in the **United States** (`processing_region: "us"`).

| Method | Path | Charged | Description |
|--------|------|---------|-------------|
| POST | `/v1/images/layers` | **yes** | Start a split |
| GET | `/v1/images/layers/jobs` | no | Your recent splits, newest first (`active=true`, `limit` 1-50, default 20) |
| GET | `/v1/images/layers/jobs/{job_id}` | no | Status; `result` once it succeeded |
| POST | `/v1/images/layers/jobs/{job_id}/cancel` | no | Cancel while queued; refunded once. A running split answers `409` with `reason: "already_running"` |

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `image_url` | string | required | Public `https://` URL or `data:image/...;base64,...`. At most 25 MB and 16,777,216 pixels in area (4096 x 4096); at least 16 x 16 |
| `layers` | integer | `4` | `3`-`8` |
| `resolution` | `640` \| `1024` | `640` | `640` (faster, up to 8 layers) or `1024` (more detail, up to 4 layers) |
| `client_ref` | object | none | Your own context, echoed back in the job. At most 2 KB as JSON |

**Pricing** (current USD rates in [`GET /v1/pricing`](/api/billing); the charge is in the `202`): three tiers, 3-4 layers at 640 px, 5-8 layers at 640 px, and any split at 1024 px. The last two are part of the **Professional plan and above** (`403 plan_required` otherwise, nothing charged). More layers than fit at the chosen resolution is a `422` that names the limit.

::: code-group

```bash [cURL]
curl https://apis.fotohub.app/v1/images/layers \
  -H "Authorization: Bearer fh_live_your_api_key" -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/poster.png", "layers": 4, "resolution": 640}'
```

```python [Python]
import os, time, requests

API = "https://apis.fotohub.app"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

job = requests.post(f"{API}/v1/images/layers", headers=H, json={
    "image_url": "https://example.com/poster.png", "layers": 4, "resolution": 640,
}, timeout=60).json()
poll_url = f"{API}{job['poll_url']}"  # only the 202 carries poll_url; keep it
while job["status"] in ("queued", "running"):
    time.sleep(5)
    job = requests.get(poll_url, headers=H, timeout=30).json()
for layer in job.get("result", {}).get("layers", []):
    print(layer["z"], layer["url"], layer["bbox"])
```

```typescript [TypeScript]
const API = "https://apis.fotohub.app";
const H = { Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`, "Content-Type": "application/json" };

let job: any = await (await fetch(`${API}/v1/images/layers`, {
  method: "POST", headers: H,
  body: JSON.stringify({ image_url: "https://example.com/poster.png", layers: 4, resolution: 640 }),
})).json();
const pollUrl = `${API}${job.poll_url}`; // only the 202 carries poll_url; keep it
while (job.status === "queued" || job.status === "running") {
  await new Promise((r) => setTimeout(r, 5000));
  job = await (await fetch(pollUrl, { headers: H })).json();
}
console.log(job.status, job.result?.layers?.length);
```

:::

The start answers `202` with `job_id`, `status: "queued"`, `layers_requested`, `resolution`, `estimate_s`, `eta_s`, `poll_url`, `processing_region: "us"`, `queue_position` (when queued behind others) and the charge fields (`cost_usd`, `currency`, `billing`). The job read back (`GET /v1/images/layers/jobs/{job_id}`) has `job_id`, `status`, `layers_requested`, `resolution`, `estimate_s`, `eta_s`, `created_at`, `started_at`, `finished_at`, `client_ref`, `processing_region` and `queue_position` while queued, but no `poll_url` and no charge fields, so keep the URL from the `202` (or build it from `job_id`). Once succeeded:

```json
{
  "result": {
    "layers": [
      {"url": "https://...png", "z": 0, "bbox": {"x": 0, "y": 0, "width": 1024, "height": 1536},
       "bbox_norm": {"x": 0, "y": 0, "width": 1, "height": 1}, "coverage": 1.0}
    ],
    "count": 4,
    "canvas": {"width": 1024, "height": 1536},
    "source_size": {"width": 1024, "height": 1536}
  }
}
```

`z` is the stacking order, `0` = bottom. A failed or cancelled split has `error_code`, `error` and `refunded`.

Errors of a split, all answered before anything is charged (`detail` ends with "Your wallet was not charged for this request."):

| Status | When |
|--------|------|
| 400 | `image_url` could not be fetched, is not valid base64 or not a readable image, or the image is smaller than 16 x 16 px |
| 402 | Not enough wallet balance (`insufficient_funds`, as above) |
| 403 | Not released to your account (`feature_disabled`), or a tier your plan does not include (5-8 layers or 1024 px below the Professional plan) |
| 409 | Cancel of a running or finished split (`not_cancellable`, with `reason`) |
| 413 | An image over 25 MB, or over the 4096 x 4096 px area limit |
| 422 | More layers than fit at the chosen resolution, a split too long for one run, or "These split settings are not offered" |
| 429 | The engine is busy (`Retry-After`), you already have the maximum number of active splits, or the daily limit of the tier is used up |
| 503 | Splitting or storage is temporarily unavailable (`Retry-After`) |

---

## Related APIs

For additional image processing capabilities beyond editing:

| API | Description | Link |
|-----|-------------|------|
| **Image Processing** | Color grading, denoise, colorize, face restore, CLIP tagging, depth maps, batch processing | [Image Processing →](/api/image-processing) |
| **Background Removal Pro** | AI-powered background removal, replacement, blur, and shadow effects | [Background Removal →](/api/background-removal) |
