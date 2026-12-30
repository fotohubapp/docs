# 3D Generation

Generate 3D models from images or text prompts.

---

## Endpoint

```
POST /v1/ai/generate/3d
```

**Authentication:** Bearer token (API key)  
**Billing:** USD from your prepaid wallet, charged before generation starts, see [Pricing](#pricing)  
**Processing:** `fh-lite-3d` and `fh-text-3d` are synchronous: one request returns the finished model. [`fh-fast-3d`](#fotohub-3d-fast), [`hunyuan-3d-3.6` and `hunyuan-3d-3.1`](#hunyuan-3d-3-1) answer `202` with a job you poll.

---

## Available Models

| Model | Name | Price (USD) | Speed | Input | Status |
|-------|------|------------:|-------|-------|--------|
| `fh-lite-3d` | FH Lite 3D | $0.160772 (`high` $0.96463, `ultra` $1.87567) | ~3 s | image | Available |
| `fh-text-3d` | FH Text 3D | $0.267953 | ~25 s | text | Available |
| `fh-fast-3d` | FOTOhub 3D Fast | $0.321543 / $0.535906 | ~1-5 min | image | Professional plan; job |
| `hunyuan-3d-3.6` | Hunyuan 3D 3.6 | $0.846154 | ~2-6 min | text, image or multiple views | Job |
| `hunyuan-3d-3.1` | Hunyuan 3D 3.1 | $0.846154 | ~2-6 min | text, image or multiple views | Job |
| `fh-pro-3d` | FH Pro 3D | $0.803859 | — | image | Not available (`422`, not charged) |

[`GET /v1/ai/generate/3d/models`](#list-available-models) returns the same ids with live `available` flags and prices.

---

## Generation Modes

### Image-to-3D

One photograph becomes a model. Use a clear object on a simple background that fills most of the frame; [removing the background](/api/image-editing) first helps.

### Text-to-3D

A description becomes a model (`fh-text-3d`, `hunyuan-3d-3.6`, `hunyuan-3d-3.1`). Name the shape, size and material.

---

## Quality Settings

`quality` is `draft`, `standard` (default), `high` or `ultra`. For `fh-lite-3d` it changes the price: `draft` and `standard` cost the base price, `high` and `ultra` cost more.

---

## Output Formats

| Format | Use case |
|--------|----------|
| `glb` | Web viewers, AR, game engines (default) |
| `obj` | 3D editing software |
| `stl` | 3D printing |

`usdz` is refused with `422` and not charged. The Hunyuan models take `glb` or `obj` here, and also `fbx` on [their own endpoint](#hunyuan-3d-3-1).

---

## Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `mode` | string | Yes | `image-to-3d` or `text-to-3d` |
| `model` | string | Yes | Model ID from the table above |
| `image_base64` | string | For image-to-3D | Base64 image, about 20 MB at most |
| `prompt` | string | For text-to-3D | Up to 500 characters |
| `quality` | string | No | See [Quality Settings](#quality-settings) |
| `format` | string | No | `glb` (default), `obj`, `stl` |
| `options` | object | No | Extra engine options |

A mode the model does not support is a `422` before any charge.

---

## Response

```json
{
  "operation": "generate_3d",
  "model": "fh-lite-3d",
  "success": true,
  "file_id": "8f3k2j1m-4n5p-4a2b-9c1d-3e4f5a6b7c8d",
  "url": "https://s1.fotohub.app/storage/v1/object/sign/cloud-drive/...",
  "storage_path": "<user_id>/3d/8f3k2j1m-4n5p-4a2b-9c1d-3e4f5a6b7c8d.glb",
  "name": "3d_model_1754899200000.glb",
  "stats": { "file_size_bytes": 2457600, "duration_ms": 3184 },
  "cost_usd": 0.160772,
  "currency": "USD",
  "billing": { "cost_usd": 0.160772, "balance_usd": 12.416538, "currency": "USD" }
}
```

`url` is a signed link valid for 2 hours. Save the file, or sign it again with [`GET /v1/ai/generate/3d/{file_id}`](#retrieve-a-generated-model). There is no thumbnail or polygon count in the answer.

### Error Responses

| Status | Meaning |
|--------|---------|
| `400` | `image_base64` or `prompt` missing. Not charged. |
| `401` | Missing or invalid API key. |
| `402` | `insufficient_funds`: the wallet cannot cover it. |
| `403` | Your plan does not include the feature. |
| `422` | Unsupported model, mode or format. Not charged. |
| `424` | The engine failed. The charge is reversed and the message says so. |
| `429` | Rate limit; wait for `Retry-After`. |

---

## Examples

### Basic Image-to-3D Generation

::: code-group

```python [Python]
import base64
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

with open("sneaker.png", "rb") as f:
    image = base64.b64encode(f.read()).decode()

result = client.generate_3d("image-to-3d", "fh-lite-3d", image=image)
print(result["file_id"], result["url"], result["cost_usd"])
```

```typescript [TypeScript]
import { readFileSync } from "node:fs";
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });

const result = (await client.generate3D({
  mode: "image-to-3d",
  model: "fh-lite-3d",
  image: readFileSync("sneaker.png").toString("base64"),
})) as unknown as { file_id: string; url: string; cost_usd: number };
console.log(result.file_id, result.url, result.cost_usd);
```

```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/ai/generate/3d \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"mode": "image-to-3d", "model": "fh-lite-3d", "image_base64": "'"$(base64 -w0 sneaker.png)"'"}'
```

:::

### Text-to-3D Generation

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")
result = client.generate_3d("text-to-3d", "fh-text-3d", prompt="a ceramic coffee mug with a rounded handle")
print(result["url"])
```

### Handling Long Generations

The synchronous call usually takes seconds, but give your HTTP client a timeout of 180 seconds. Do not poll it: there is no queue behind `fh-lite-3d` and `fh-text-3d`.

### Download and Save 3D Model

```python
import requests

model = requests.get(result["url"], timeout=120)
model.raise_for_status()
with open("model.glb", "wb") as f:
    f.write(model.content)
```

---

## Retrieve a Generated Model

```
GET /v1/ai/generate/3d/{file_id}
```

Free. Returns a fresh signed `url` plus `name`, `model`, `mode`, `format`, `created_at` and `stats` for a model you already generated; `status` is always `completed`. It is not a status poll for jobs.

```python
asset = client.get_3d_status(result["file_id"])
print(asset["url"])
```

---

## List Available Models

```
GET /v1/ai/generate/3d/models
```

No key needed.

```bash
curl https://apis.fotohub.app/v1/ai/generate/3d/models
```

---

## FOTOhub 3D Fast

FOTOhub 3D Fast turns one image into a **textured 3D model (GLB)** on FOTOhub GPU servers. Unlike the other models it is an **asynchronous job**: the start answers `202` and you poll the job. It is charged once when accepted and refunded automatically if it fails or is cancelled. The finished model is also added to your 3D library.

| Method | Path | Charged | Description |
|--------|------|---------|-------------|
| POST | `/v1/ai/generate/3d/fast` | **yes** | Start a model |
| POST | `/v1/ai/generate/3d/fast/quote` | no | Plan check, both detail presets with their ETA and price key |
| GET | `/v1/ai/generate/3d/fast/jobs` | no | Your recent jobs, newest first |
| GET | `/v1/ai/generate/3d/fast/jobs/{job_id}` | no | Status; `result` with a download link once it succeeded |
| POST | `/v1/ai/generate/3d/fast/jobs/{job_id}/cancel` | no | Cancel a queued or running job; refunded at once |

`POST /v1/ai/generate/3d` with `"model": "fh-fast-3d"`, `"mode": "image-to-3d"` and `image_url` (or `image_base64`), plus optional `detail` and `seed`, starts the same job and answers the same `202`.

::: warning Plan and availability
3D Fast is part of the **Professional plan and above**: a lower plan answers `403 plan_required` (`required_plan`, `upgrade_url`, `feature`, `message`) and nothing is charged. While it is not released to your account, starts answer `403 {"detail": {"error": "feature_disabled", "flag": "<feature id>"}}` and the quote answers `{"available": false, "reason": "feature_disabled", "flag_on": false}`.
:::

### Request

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `image_url` | string | required | `https://` URL or `data:image/...;base64,...`: PNG, JPEG or WebP |
| `detail` | `"standard"` \| `"high"` | `"standard"` | `standard` (about 1 minute) or `high` (about 3-5 minutes, finer geometry) |
| `seed` | integer | none | `0` to `2147483647`: the same image, detail and seed give a repeatable result |
| `client_ref` | object | none | Your own context, echoed back in the job. At most 2 KB as JSON |

**Image limits:** at most 25 MB and 40 MP; each side at least 64 px.

**Price:** one charge per model, by detail preset: `high` costs more than `standard`. The quote returns each preset's ETA and a `price_key`; `standard` is $0.321543 and `high` $0.535906 (live values: [`GET /v1/pricing`](/api/billing)). The charge of a started job is in its response (`cost_usd`, `billing`).

::: code-group

```bash [cURL]
curl https://apis.fotohub.app/v1/ai/generate/3d/fast \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/sneaker.png", "detail": "standard"}'
```

```python [Python]
import os, time, requests

API = "https://apis.fotohub.app"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

job = requests.post(f"{API}/v1/ai/generate/3d/fast", headers=H,
                    json={"image_url": "https://example.com/sneaker.png", "detail": "standard"},
                    timeout=120).json()
print("charged USD:", job["cost_usd"], "ETA s:", job["eta_s"])
while job["status"] in ("queued", "running"):
    time.sleep(15)
    job = requests.get(f"{API}{job['poll_url']}", headers=H, timeout=30).json()
if job["status"] == "succeeded":
    glb = requests.get(job["result"]["url"], timeout=120).content   # signed link, valid 1 hour
    open("sneaker.glb", "wb").write(glb)
else:
    print(job["error_code"], job["error"], "refunded:", job["refunded"])
```

```typescript [TypeScript]
const API = "https://apis.fotohub.app";
const H = { Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`, "Content-Type": "application/json" };

let job: any = await (await fetch(`${API}/v1/ai/generate/3d/fast`, {
  method: "POST", headers: H,
  body: JSON.stringify({ image_url: "https://example.com/sneaker.png", detail: "standard" }),
})).json();
while (job.status === "queued" || job.status === "running") {
  await new Promise((r) => setTimeout(r, 15000));
  job = await (await fetch(`${API}${job.poll_url}`, { headers: H })).json();
}
console.log(job.status, job.result?.url, job.result?.triangles);
```

:::

### The job

```jsonc
{
  "job_id": "4b8f2c1d-6e3a-4f9b-a1c2-7d8e9f0a1b2c",
  "model": "fh-fast-3d",
  "engine": "FOTOhub 3D Fast",
  "status": "queued",             // queued | running | succeeded | failed | cancelled
  "detail": "standard",
  "seed": null,
  "source_size": {"width": 1024, "height": 1024},
  "estimate_s": 63,
  "eta_s": 63,                    // null once finished
  "progress": null,               // 1.0 once succeeded
  "queue_position": null,
  "created_at": "2026-10-09T10:00:00+00:00",
  "started_at": null,
  "finished_at": null,
  "client_ref": null,
    "poll_url": "/v1/ai/generate/3d/fast/jobs/4b8f2c1d-6e3a-4f9b-a1c2-7d8e9f0a1b2c"
  // the start response adds the charge fields: cost_usd, currency, billing
}
```

- **`result`** (once `status` is `succeeded`): `url` (a signed GLB link valid for 1 hour, `url_expires_in: 3600`; read the job again for a fresh one), `storage_path`, `bucket`, `name`, `mime_type: "model/gltf-binary"`, `size_bytes`, `triangles`, `vertices`, `has_normals`, `textures`, `detail`, `seed`, `duration_ms`.
- **On `failed` / `cancelled`**: `error_code` (`engine_busy`, `engine_failed`, `engine_rejected`, `timeout`, `lost`, `bad_result`, `storage`, `interrupted`, `cancelled`), `error` and `refunded`.
- When a model is ready, a `3d.fast.completed` webhook event is sent with `job_id`, `file_id`, `detail`, `triangles` and `poll_url`.

### Quote

`POST /v1/ai/generate/3d/fast/quote` with `{"detail": "standard" | "high"}` (default `standard`). Free. The answer: `flag_on`, `plan_ok`, `required_plan`, `upgrade_url`, `model`, `detail`, `price_key`, `estimate_s`, `cold_start` (true when the model has to load first; the estimate includes it), `presets` (both presets as `{detail, price_key, estimate_s}`), `available`, and `reason: "plan_required"` when your plan does not include it.

### Jobs and cancel

- `GET /v1/ai/generate/3d/fast/jobs` returns `{"jobs": [...]}`, newest first; `active=true` lists unfinished jobs only, `limit` is 1-50 (default 20). The list does not sign download links: read one job for its `url`.
- `POST /v1/ai/generate/3d/fast/jobs/{job_id}/cancel` stops a `queued` or `running` job and refunds it at once. A finished job answers `409 {"detail": {"error": "not_cancellable", "status": "...", "message": "This 3D model has already finished or is being delivered."}}`.
- An unknown id, or a job of another account, answers `404 {"detail": "Job not found"}`.

### Errors

Refusals before the charge end their message with "Your wallet was not charged for this request.".

| Status | `error` | When |
|--------|---------|------|
| 400 | `bad_input` | `image_url` could not be fetched, is not valid base64, or is not a readable image |
| 400 | `url_blocked` | The URL is not a public https URL (see [URL refused](/api/errors#url-refused-400)) |
| 402 | `insufficient_funds` | The wallet cannot cover the charge |
| 403 | `feature_disabled`, `plan_required` | See above |
| 409 | `not_cancellable` | Cancel of a finished job |
| 413 | `too_large` | Image over 25 MB or 40 MP |
| 422 | `fast3d_limit` | `code`: `bad_type` (not PNG, JPEG or WebP), `too_small` (under 64 px), `too_large`, `bad_detail`, `bad_seed`; with `message` and `limits` |
| 429 | `engine_busy` | The 3D engine is busy: `retry_after_s` and a `Retry-After` header |
| 503 | `engine_unavailable` | The 3D engine is temporarily unavailable |

---

## Hunyuan 3D 3.6 and 3.1 {#hunyuan-3d-3-1}

Textured model from text, one image or several views, up to 1.5 million faces. Version 3.6 is the newer one. A job: the start answers `202`, you poll, and a failure is refunded.

| Method | Path | Description |
|--------|------|-------------|
| POST | `/v1/ai/generate/3d/hunyuan` | Start (charged) |
| GET | `/v1/ai/generate/3d/hunyuan/quote` | Availability per version and mode, and the price key (free) |
| GET | `/v1/ai/generate/3d/hunyuan/jobs/{job_id}` | Status and result |
| GET | `/v1/ai/generate/3d/hunyuan/jobs` | Your recent jobs |
| POST | `/v1/ai/generate/3d/hunyuan/jobs/{job_id}/cancel` | 3.1 only: cancel before the engine starts it (refunded) |

| Field | Default | Description |
|-------|---------|-------------|
| `version` | `"3.1"` | `"3.6"` or `"3.1"`. Send `"3.6"` for the newer model. |
| `prompt` / `image_url` / `views` | — | Exactly one. `prompt` is up to 1,024 characters. `views` is 2-8 `{view, image_url}` objects, each view once, with a `front`; the others are `back`, `left`, `right`, `top`, `bottom`, `left_front`, `right_front`. |
| `generate_type` | `normal` | `normal` (shape and texture), `geometry` (shape only) or `texture` (paint your own mesh) |
| `mesh_url` | — | Required for `texture`, refused otherwise: your GLB or OBJ, up to 100 MB. The look comes from `image_url` or `views`, not from a `prompt`. |
| `keep_uv` | `false` | 3.6 with `texture` only: paint on the UV layout your mesh already has |
| `format` | `glb` | The GLB is always delivered; `obj` or `fbx` come in addition, see below |
| `pbr` | 3.6: `true`, 3.1: `false` | PBR materials |
| `face_count` | 3.6: `1500000`, 3.1: `500000` | Any whole number from 3,000 to 1,500,000. Not used for `texture`. |
| `seed` | — | `0` to `2147483647` |
| `client_ref` | — | Your own context, echoed back in the job. At most 2 KB as JSON |

**Images:** PNG, JPEG or WebP, at most 10 MB each, shorter side at least 128 px.

| `generate_type` | USD (3.6 and 3.1) | `format` |
|-----------------|------------------:|----------|
| `normal` | 0.846154 | `glb`, `obj`, `fbx` |
| `geometry` | 0.384615 | `glb`; 3.1 also `fbx` |
| `texture` | 0.461538 | `glb`, `obj` |

The price does not depend on `face_count`, `pbr` or the number of views.

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/3d/hunyuan \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"version": "3.6", "prompt": "a low wooden stool", "format": "fbx", "face_count": 300000}'
```

The job has `status` (`queued`, `running`, `succeeded`, `failed`, `cancelled`), `version`, `generate_type`, `progress`, `cancellable`, `poll_url`, and on success `result` with `url`, `file_id`, `triangles` and any extra `files`. The links are valid for 1 hour; read the job again for fresh ones.

- **Two unfinished jobs per account.** A third start, or a start while the engine is full, answers `429 engine_busy` with `Retry-After: 60` and is not charged.
- **3.6 jobs may wait for their turn** and are stopped and refunded after 60 minutes, waiting included (3.1: 30 minutes).
- **3.6 jobs cannot be cancelled** (`cancellable: false`); cancel answers `409 not_cancellable`.

`POST /v1/ai/generate/3d` with `"model": "hunyuan-3d-3.6"` or `"hunyuan-3d-3.1"` starts the same job with one image or a prompt of up to 500 characters. It takes `format` (`glb`, `obj`), `seed`, and `pbr` and `face_count` inside `options`; for `views`, `fbx`, `geometry` and `texture` use the endpoint above.

---

## Model Comparison

| | `fh-lite-3d` | `fh-text-3d` | `fh-fast-3d` | `hunyuan-3d-3.6`, `hunyuan-3d-3.1` |
|---|---|---|---|---|
| Image input | Yes | No | Yes | Yes |
| Text input | No | Yes | No | Yes |
| Textured | Vertex colors | Vertex colors | Yes | Yes |
| Answer | Synchronous | Synchronous | Job | Job |

### When to Use Each Model

Previews and batches: `fh-lite-3d`. No photo: `fh-text-3d`. Textured result from a photo: `fh-fast-3d`. Highest detail, PBR, several views or a texture for your own mesh: `hunyuan-3d-3.6`.

---

## Rate Limits

Limits depend on your tier, see `GET /v1/tiers/current`.

---

## Pricing

| Model | Price per generation |
|-------|---------------------:|
| `fh-lite-3d` `draft` / `standard` | $0.160772 |
| `fh-lite-3d` `high` | $0.96463 |
| `fh-lite-3d` `ultra` | $1.87567 |
| `fh-text-3d` | $0.267953 |
| `fh-fast-3d` `standard` / `high` | $0.321543 / $0.535906 |
| `hunyuan-3d-3.6`, `hunyuan-3d-3.1` | $0.846154 (geometry $0.384615, texture $0.461538) |

A failed generation is refunded. `GET /v1/pricing` is the live source.

---

## Related APIs

- [Image Editing](/api/image-editing) — remove backgrounds before 3D generation
- [Image Generation](/api/image-generation)
- [Models](/api/models)
- [Billing & Pricing](/api/billing)
