# 3D quickstart

Text-to-3D and image-to-3D, billed per request rather than per second. The quick
models answer on the same request; the detailed ones run as jobs.

> Prerequisite: a key and a funded wallet — see the [Quickstart](/guides/quickstart).

## The models

```bash
curl -s https://apis.fotohub.app/v1/ai/generate/3d/models
```

No key needed.

| Model | Mode | Typical time | USD / request | Answer |
|---|---|---|---|---|
| `fh-lite-3d` | image-to-3d | ~3 s | 0.160772 | synchronous |
| `fh-text-3d` | text-to-3d | ~25 s | 0.267953 | synchronous |
| `fh-fast-3d` | image-to-3d | ~1-5 min | 0.321543+ | job, Professional plan |
| `hunyuan-3d-3.6`, `hunyuan-3d-3.1` | text, image or views | ~2-6 min | 0.846154 | job |

`fh-pro-3d` is listed with `available: false` and cannot be generated.

## Submit

```
POST https://apis.fotohub.app/v1/ai/generate/3d
```

::: code-group

```bash [text-to-3d]
curl -X POST https://apis.fotohub.app/v1/ai/generate/3d \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "text-to-3d",
    "model": "fh-text-3d",
    "prompt": "a ceramic coffee mug with a rounded handle",
    "format": "glb",
    "quality": "standard"
  }'
```

```bash [image-to-3d]
curl -X POST https://apis.fotohub.app/v1/ai/generate/3d \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "image-to-3d",
    "model": "fh-lite-3d",
    "image_base64": "'"$(base64 -w0 mug.png)"'",
    "format": "glb"
  }'
```

:::

| Field | Type | Notes |
|---|---|---|
| `mode` | string | **Required.** `image-to-3d` or `text-to-3d`. |
| `model` | string | **Required.** See the table above. |
| `image_base64` | string | Required when `mode` is `image-to-3d`. |
| `prompt` | string | Required when `mode` is `text-to-3d`. Max 500 characters. |
| `quality` | string | `draft`, `standard`, `high`, `ultra`. Default `standard`. On `fh-lite-3d`, `high` and `ultra` cost more. |
| `format` | string | `glb`, `obj`, `stl`. Default `glb`. |
| `options` | object | Model-specific extras. |

A mode/field mismatch — `text-to-3d` without a `prompt`, or `image-to-3d`
without `image_base64` — is a `400` raised **before** the wallet is charged.

## The response comes back on the same request

For `fh-lite-3d` and `fh-text-3d` the call is **synchronous**: it holds the connection until the
mesh exists and returns `file_id` and `url`. For the job models see the reference:
[3D Fast](/api/3d-generation#fotohub-3d-fast) and [Hunyuan 3D](/api/3d-generation#hunyuan-3d-3-1).

`GET /v1/ai/generate/3d/{job_id}` does exist, but it is not a poll — it re-signs
the expiring download link for an asset that is already finished, and it is free.
Use it when a `url` from an earlier generation has expired. Passing the
`file_id` the generate call returned is what it expects.

The wallet is charged before the GPU is called. A `402` with
`code: insufficient_funds` means the wallet could not cover the request, and
nothing was started. A generation that fails on the engine side is refunded, and
the response says so explicitly.

## Where it runs

Some processing runs on FOTOhub servers in the United States, including the image analysis tools (background
removal, segmentation) you might use to prepare a photo. See [Compare](/guides/compare#_3-eu-data-storage).

## Next

[3D Generation reference](/api/3d-generation) ·
[Model catalogue](/api/models)
