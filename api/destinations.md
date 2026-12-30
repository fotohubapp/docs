# Output destinations (BYOB — bring your own bucket)

Attach an S3-compatible bucket you own, bind an API key to it, and everything
that key generates lands in your storage instead of leaving you to download
expiring signed URLs.

::: warning These endpoints are configured from a session, not from an API key
`/v1/destinations` authenticates with a **user session JWT**. An `fh_live_*` key
gets `401` on every one of them — verified against production.

That is the intended split. You *create* a destination once, signed in to the
Console. Your API key then *uses* it automatically on every generation. There
is nothing to call at generation time, and your bucket credentials never travel
in a generation request.
:::

## How the pieces fit

1. Create a destination (Console, or the endpoints below from a session).
   FOTOhub tests the credentials immediately — see below.
2. Bind it to an API key, via the `destination_id` field on
   `POST /v1/auth/keys`, or on an existing key with
   `PATCH /v1/auth/keys/{key_id}`.
3. Generate as usual. Output is written to your bucket, and the response
   carries a `delivery` block describing where it went.

Per-key delivery rules — different models or endpoints writing to different
prefixes — are managed through
`GET,POST /v1/auth/keys/{key_id}/output-rules` and
`PATCH,DELETE /v1/auth/keys/{key_id}/output-rules/{rule_id}`.

## Endpoints

| Method | Path | Notes |
|---|---|---|
| `GET` | `/v1/destinations/presets` | **Public — no auth.** Static provider config for a connect form. |
| `GET` | `/v1/destinations` | List your destinations, each with the keys pointed at it |
| `POST` | `/v1/destinations` | Attach a bucket. Returns `201` with the probe result in `status`. |
| `PATCH` | `/v1/destinations/{destination_id}` | Rename, re-key, enable/disable |
| `POST` | `/v1/destinations/{destination_id}/verify` | Re-run the credential probe |
| `DELETE` | `/v1/destinations/{destination_id}` | Detach. Accepts `?force=true`. |

## Supported providers

`GET /v1/destinations/presets` is public and returns the live list with each
provider's regions and quirks:

| `providerPreset` | Provider |
|---|---|
| `aws` | Amazon S3 |
| `r2` | Cloudflare R2 |
| `b2` | Backblaze B2 |
| `spaces` | DigitalOcean Spaces |
| `wasabi` | Wasabi |
| `custom` | Any S3-compatible endpoint (MinIO and others) |

Each preset carries `needs_account_id`, `needs_endpoint` and `force_path_style`,
so a connect form can ask for exactly the fields that provider requires rather
than showing every field to everyone.

The number of destinations depends on your plan (the free plan allows one; the
most any plan allows is 10).

## Creating a destination

```http
POST /v1/destinations
Content-Type: application/json
```

| Field | Type | Notes |
|---|---|---|
| `name` | string | **Required.** 1–80 characters. |
| `providerPreset` | string | Default `aws`. One of the presets above. |
| `bucketName` | string | Your bucket, max 255 characters. |
| `region` | string | Default `eu-central-1`. |
| `accountId` | string | Required by providers whose preset says `needs_account_id` — Cloudflare R2, for instance. |
| `endpointUrl` | string | Required when `providerPreset` is `custom`. |
| `forcePathStyle` | boolean | Overrides the preset's default. MinIO usually needs `true`. |
| `pathPrefix` | string | Prefix every object with this, e.g. `fotohub/renders`. |
| `accessKeyId` | string | Your access key. |
| `secretAccessKey` | string | Your secret. |

A destination can also point at a FOTOhub storage bucket you rent: send
`"kind": "console_bucket"` with `name`, `bucketId` and optionally `pathPrefix`.
It needs no credentials.

::: warning Read `status` in the create response
FOTOhub writes, reads and deletes a probe object in your bucket while creating
the destination. The call returns `201` even when the probe fails: check that
`status` is `active`, and read `last_error` if it is not. A `failed`
destination receives nothing. After fixing permissions or rotating credentials,
run `POST /v1/destinations/{destination_id}/verify`.
:::

## Updating

`PATCH /v1/destinations/{destination_id}` accepts `name`, `pathPrefix`,
`status` (`active` or `disabled`), and a new `accessKeyId` /
`secretAccessKey` pair. Disabling a destination does not fail generations; the
output stays in FOTOhub storage and is not delivered.

Deleting a destination that active keys or output rules still use is refused
unless you pass `?force=true`.

## Related

[Delivery to your bucket](/guides/bucket-delivery) ·
[Authentication](/api/authentication) ·
[API surface map](/api/surface-map)
