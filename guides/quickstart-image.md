# Image quickstart

One endpoint generates images. Most models answer on the same request.

> Prerequisite: a key and a funded wallet. See the [Quickstart](/guides/quickstart).

## The endpoint

```
POST https://apis.fotohub.app/v1/ai/generate/image
```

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

## Request fields

| Field | Type | Notes |
|---|---|---|
| `prompt` | string | **Required.** A missing prompt is a `400` and is not charged. |
| `model` | string | Defaults to `gpt-image-2.5-flare`. See [Models](/api/models#image-generation-models). |
| `aspect_ratio` | string | `1:1`, `16:9`, `9:16`, `4:3`, `3:4`. Default `1:1`. |
| `image_size` | string | `1K`, `1.5K`, `2K`, `3K`, `4K`. Sets the price on size-priced models. |
| `num_images` | int | 1 to 8. Charged up front; the difference is refunded if fewer come back. |
| `seed`, `negative_prompt` | | Optional, where the model supports them. |

## Response

A `200` with `images[]`, `cost_usd` and a `billing` block. Read `images[0].url` (a **signed, expiring** link,
so download the file or send it to your own bucket) and `cost_usd`.

## Picking a model

```bash
curl -s "https://apis.fotohub.app/v1/models?category=image"
```

No key needed.

| Model | USD / image |
|---|---|
| `seedream-5-0-260128` | 0.0315 |
| `flux-2-pro` (1K) | 0.03 |
| `grok-imagine-image` | 0.02 |
| `ida-q-image-2` (our own model, asynchronous) | from 0.08 |

Prices move; the live list is authoritative.

## Asynchronous models

`ida-q-image-2` and the [producer models](/api/image-generation#producer-image-models) (Nano Banana, Kling
Image, Midjourney and others) answer `202` with a `job_id` and a `poll_url`. Poll the `poll_url` until
`status` is `completed` or `failed`. See [IDA Q](/api/ida-q).

## Editing an existing image

```
POST https://apis.fotohub.app/v1/ai/edit/image
```

See [Image Editing](/api/image-editing).

## Delivering to your own bucket

Pass an `output` object and the result is written to your own storage. See
[Bucket delivery](/guides/bucket-delivery).

## Next

[Image Generation reference](/api/image-generation) ·
[Model catalogue](/api/models) ·
[Video quickstart](/guides/quickstart-video)
