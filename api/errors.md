# Error Handling

The FOTOhub API uses conventional HTTP status codes and returns structured JSON error responses for every failure. This page covers all error codes, the response format, retry strategies, idempotency, and best practices for building resilient integrations.

::: info SDK Auto-Handling
The official SDKs (Python and TypeScript) classify errors automatically, retry transient failures with exponential backoff, and raise typed exceptions. If you are building a new integration, start with the SDK for the smoothest experience.
:::

## Error Response Format

::: warning Read the status code and `detail`, not just the fields below
Most endpoints return a compact body — `{"detail": "prompt is required"}` — and the
rate limiter returns `{"error": "Rate limit exceeded. Please try again later."}`. Treat
`error`, `message` and `details` as optional and branch on the **HTTP status code**,
which is always meaningful. For correlating a call with support, use the
`X-Request-Id` **response header**, which is present on every response — see
[Request ID for Support](#request-id-for-support). The body carries `request_id`
only on a `500`.
:::

Where a richer body is returned, the whole of it sits **inside `detail`** — the framework
puts it there, so `error` and `message` are one level down, not at the top. Use `error`
for programmatic handling and `message` for user-facing display.

```json
{
  "detail": {
    "error": "insufficient_funds",
    "message": "Insufficient funds: this request costs $0.045000 but your balance is $0.002000. Top up your wallet with at least $0.043000 to continue. The FOTOhub API is prepaid: no credits or subscription plan can pay for API usage.",
    "required_usd": 0.045,
    "balance_usd": 0.002,
    "shortfall_usd": 0.043,
    "currency": "USD",
    "charged": false,
    "topup_url": "https://fotohub.app/console/wallet"
  }
}
```

### Response Fields

| Field | Type | Always Present | Description |
|-------|------|----------------|-------------|
| `detail` | string \| object | No | The only field most endpoints return. A string for simple failures; an object carrying `error`/`message` and extra context for the richer ones (see the [429 bodies](/api/rate-limits#_429-too-many-requests)). Check its type before indexing into it. |
| `error` | string | No | Machine-readable error code in snake_case, where present. Use for switch/match statements. |
| `message` | string | No | Human-readable description. Safe to display to end users. |
| `details` | object | No | Additional context — varies by error code. May include limits, field names, or URLs. |
| `request_id` | string | No | Our identifier for the call, returned in the body on `500` responses. Present as the `X-Request-Id` header on **all** responses; prefer the header. |

## HTTP Status Codes

The API uses standard HTTP status codes to indicate the outcome of a request. Codes in the 2xx range indicate success, 4xx indicate client errors, and 5xx indicate server-side failures.

| Status | Name | Description | Retryable |
|--------|------|-------------|-----------|
| 200 | OK | Request succeeded. Response body contains the result. | No |
| 201 | Created | Resource successfully created (e.g., new API key, project). | No |
| 400 | Bad Request | Invalid parameters, malformed JSON, or missing required fields. | No |
| 401 | Unauthorized | Missing or invalid API key in the Authorization header. | No |
| 402 | Payment Required | Your prepaid wallet cannot cover this request. Carries the price, your balance and the shortfall — see [402 Payment Required](#_402-payment-required). | No |
| 403 | Forbidden | API key does not have permission for this resource or action. | No |
| 404 | Not Found | The endpoint or requested resource does not exist. | No |
| 409 | Conflict | Resource already exists (e.g., duplicate project name), or `price_changed`: the price you confirmed with `quote_credits` is no longer the price. Nothing was charged. See [Price changed (409)](#price-changed-409). | No (re-quote first) |
| 413 | Payload Too Large | Request body or uploaded file exceeds the maximum allowed size. | No |
| 422 | Unprocessable Entity | Valid JSON but semantically invalid (e.g., negative duration). | No |
| 424 | Failed Dependency | The upstream model provider failed after the request was accepted, or answered with nothing in it. The charge is reversed; `detail` is a string that ends with `Your wallet was not charged for this request.` when the refund went through. A `424` whose `detail` contains `PRICING_NOT_CONFIGURED` is a model with no configured price — see [Pricing not configured](#pricing-not-configured-424-503). | Yes |
| 429 | Too Many Requests | Rate limit exceeded. Check Retry-After header. | Yes |
| 500 | Internal Server Error | Unexpected server-side failure. Please report with request_id. | Yes |
| 502 | Bad Gateway | Upstream AI provider timed out or returned invalid response. | Yes |
| 503 | Service Unavailable | Model or service temporarily down for maintenance. | Yes |
| 504 | Gateway Timeout | Request exceeded the maximum allowed processing time. | Yes |

## Error Codes Reference

Machine-readable `error` codes, grouped by what they refuse. Every code below appears
inside `detail`, alongside a human-readable `message` and whatever context is useful for
recovery — `limit` and `current` on a plan gate, `valid_tiers` on a bad tier, and so on.

::: warning Not every failure has a code
Many endpoints answer with a plain string — `{"detail": "prompt is required"}` — so
**branch on the HTTP status first** and treat `detail.error` as extra detail when it
happens to be an object.

`402` is the exception, and the one worth handling precisely: every out-of-funds refusal
across the whole API is an object carrying `error: "insufficient_funds"` and the amounts
behind it. See [402 Payment Required](#_402-payment-required).
:::

### Authentication and Access

| Error Code | HTTP Status | Description | Recovery Action |
|------------|-------------|-------------|-----------------|
| `authentication_required` | 401 | No `Authorization` header. Every endpoint requires one. | Send `Authorization: Bearer fh_live_…`. |
| `api_access_required` | 403 | The account has no API entitlement (`reason` says which). | Subscribe to an API plan in the console. |
| `email_not_verified` | 403 | Email not confirmed, and a purchase was attempted. | Confirm the address from the inbox, then retry. |
| `account_suspended` | 403 | The account is suspended. | Contact support. |
| `account_too_new` | 403 | Wallet top-ups require the account to be at least an hour old. | Wait, then retry. |
| `entitlement_check_unavailable` | 503 | We could not verify entitlement — our side, not yours. | Retry with backoff. |
| `insufficient_scope` | 403 | The API key lacks the scope for this resource (`required_scope`, `granted_scopes` included). | Add the scope to the key. See [Authentication](/api/authentication#_403-forbidden). |
| `read_only_key` | 403 | A `read-only` key (or a key of unknown type) attempted anything other than `GET`/`HEAD`/`OPTIONS`. Refused before any charge. | Use a `write` key. |
| `credential_not_allowed` | 403 | A storage bucket key (`fhub_bkt_live_*`) called something other than its own bucket's photos. | Use an account API key. |
| `origin_not_allowed` | 403 | The key has `allowedReferrers` and the browser `Origin`/`Referer` is not on the list. | Call from an allowed site or update the key. |
| `rotation_failed` | 502 | Key rotation failed and was undone; `old_key_active: true`. | Retry the rotation. |
| `rotation_outcome_unknown` | 503 | Key rotation result could not be confirmed; `old_key_active: true`. | Retry the rotation. |

The 403 codes above are objects inside `detail` (`error`, `message`, `docs`). Details and the credential matrix are on [Authentication](/api/authentication#what-each-credential-may-call).

### Service availability and charged results

| Error Code | HTTP Status | Description | Recovery Action |
|------------|-------------|-------------|-----------------|
| `dependency_unavailable` | 503 | We could not read your data. Returned by the Console overview, logs, jobs, billing report and billing transactions endpoints and by `/v1/usage` instead of an empty list or a zero total. **This is not an empty account.** Body: `{"detail": {"code": "dependency_unavailable", "message": "…", "request_id": "…", "retryable": true}}`, with `Retry-After: 5` and `X-Request-Id` headers. | Retry after `Retry-After` seconds. |
| `charged_result_unavailable` | 500 | The operation **was paid for**, but its result could not be returned. Body: `{"error": {"code": "charged_result_unavailable", "message": "…", "request_id": "…", "charged": true}}` (the same text is also in `detail`). | Retry with the **same** `X-Idempotency-Key`: the same answer is replayed and you are not charged again. Never retry with a new key. Contact support with the `request_id`. |

When a charge succeeded but the balance read afterwards failed, charge responses carry `"balance_usd": null` and `"balance_known": false`. The balance is unknown, never zero; read it again from `/v1/billing` or the console.

### Storage

| Error Code | HTTP Status | Description |
|------------|-------------|-------------|
| `STORAGE_CREDENTIALS_INVALID`, `STORAGE_BUCKET_MISSING`, `STORAGE_BACKEND_MISCONFIGURED`, `STORAGE_PROVIDER_CONFIG_ERROR` | 424 | The bucket's storage backend cannot serve the request. Not retryable; contact support. |
| `STORAGE_OPERATION_UNSUPPORTED` | 409 | The operation is not available for this bucket: bucket configuration changes (versioning, SSE-KMS, lifecycle, CORS, policy, replication, CDN and similar) and those options at bucket creation. Not retryable; see [S3 compatibility](/api/storage#s3-compatibility). |
| `BUCKET_READ_ONLY` | 403 | The bucket is decommissioning or suspended: reads and exports work, writes are refused. |
| `STORAGE_METADATA_KEY_UNSUPPORTED` | 400 | A custom metadata key is not supported by the bucket's storage backend. |

See [Storage backend errors](/api/storage#storage-backend-errors) for what to do for each.

### Pagination (Console lists)

| Error Code | HTTP Status | Description | Recovery Action |
|------------|-------------|-------------|-----------------|
| `invalid_cursor` | 400 | The `cursor` was not issued by this API, belongs to a different `project_id` filter, or was sent together with `offset`. | Start again without the cursor. |
| `offset_too_large` | 400 | `offset` exceeds the maximum (2000 on Console jobs). | Page with `next_cursor` instead. |

### Billing, Plans and Tiers

| Error Code | HTTP Status | Description | Recovery Action |
|------------|-------------|-------------|-----------------|
| `insufficient_funds` | 402 | The wallet cannot pay for this request. Carries `required_usd`, `balance_usd`, `shortfall_usd`, `charged: false`, `topup_url`. | Top up by at least `shortfall_usd`. |
| `insufficient_funds` (S3 bucket) | 402 | The wallet cannot cover the bucket's up-front reservation. Same fields, plus a `hint`. | Top up, or create the bucket with `billing_mode: "invoice_monthly"`. |
| `insufficient_funds` (storage accrual) | 402 | The wallet is empty and the endpoint bills by accrual, not per request — see `billed: "hourly_storage"`. Carries `balance_usd` but **no** `required_usd` or `shortfall_usd`, because there is no single amount to quote. | Top up any amount. Branch on `error`, never on `required_usd`. |
| `plan_gate_exceeded` | 403 | Your plan's cap for this resource. Carries `current`, `limit`, `tier`. | Upgrade, or delete an existing resource. |
| `key_limit_reached` | 400 | Maximum API keys for the tier. Carries `max_keys`, `upgrade_url`. | Revoke a key or upgrade. |
| `feature_not_available` | 403 | Feature not on this tier. Carries `required_tiers`. | Upgrade to one of `required_tiers`. |
| `model_not_available` | 403 | The model is not on your tier. Carries `tier`, `model`. | Use a permitted model or upgrade. |
| `invalid_tier` | 400 | Unknown tier slug. Carries `valid_tiers`. | Pick one of `valid_tiers`. |
| `invalid_upgrade` | 400 | That upgrade path does not exist. Carries `valid_upgrades`. | Pick one of `valid_upgrades`. |
| `already_subscribed` | 400 | Already on the requested tier. | Nothing to do. |
| `enterprise_only` | 400 | Enterprise is by application. | `POST /v1/tiers/enterprise/apply`. |
| `application_pending` | 400 | An enterprise application is already open. | Wait for the decision. |

### Rate Limiting

| Error Code | HTTP Status | Description | Recovery Action |
|------------|-------------|-------------|-----------------|
| `rate_limit_exceeded` | 429 | Too many requests. Three limiters can produce it — see [Rate limits](/api/rate-limits#_429-too-many-requests). | Wait for the `Retry-After` header, then retry. |

### Prices and Quotes

| Error Code | HTTP Status | Description | Recovery Action |
|------------|-------------|-------------|-----------------|
| `price_changed` | 409 | You sent `quote_credits` and the price is no longer that figure. Carries `quoted_credits` and `current_credits` (plus `billed_seconds` on Upscale Pro). Nothing was charged. | Show the new price (on Upscale Pro you can also quote again), then resend with the new figure. See [Price changed (409)](#price-changed-409). |
| `PRICING_NOT_CONFIGURED` | 424 or 503 | The video model has no price configured on our side, so the request is refused instead of being billed at a guessed price. With an API key it arrives as a `424` whose string `detail` contains `PRICING_NOT_CONFIGURED`, and the charge is reversed. Over an MCP (OAuth) connection it is a `503` with the code in `detail.code`, refused before any charge. | Use another model or retry later. See [Pricing not configured](#pricing-not-configured-424-503). |

### Media URLs

The routes that download or forward a URL you pass (`image_url`, `video_url`, `audio_url`,
`mask_url`, `image_urls[]` and the rest) check it before anything is charged: AI generation
under `/v1/ai/*`, image editing and processing, background, vision, video editing,
upscaling, lip sync, 3D, shorts, story and UGC.

| Error Code | HTTP Status | Description | Recovery Action |
|------------|-------------|-------------|-----------------|
| `url_blocked` | 400 | The URL is not a public `https` address. Carries `field` (the parameter name, with the index for lists, e.g. `image_urls[2]`) and `charged: false`. The URL itself is never echoed back. | Serve the file from a public `https://` URL on port 443, without credentials in it. See [URL refused (400)](#url-refused-400). |

### IDA Q image models

`ida-q-image` and `ida-q-image-2` refuse a job before it is queued with a `detail.code`
(`MODEL_DISABLED`, `PLAN_REQUIRED`, `TOO_MANY_ACTIVE`, `DAILY_LIMIT`, `QUEUE_FULL`,
`INVALID_REQUEST`, `JOB_ID_CONFLICT`, `CONTENT_POLICY`, `TEMPORARY_ERROR` and a few
more), always with `charged: false`. The full table, with status codes and extra fields,
is on [IDA Q](/api/ida-q#errors).

### Output Routing and Destinations

Only relevant if you route generations to your own bucket.

| Error Code | HTTP Status | Description | Recovery Action |
|------------|-------------|-------------|-----------------|
| `missing_fields` | 400 | An external destination is missing required fields. Carries `fields`. | Supply everything in `fields`. |
| `credentials_not_allowed` | 400 | Credentials were sent for a destination kind that manages its own. | Drop the credentials. |
| `bucket_id_required` | 400 | A console-managed destination needs `bucket_id`. | Send the bucket id. |
| `account_id_required` | 400 | The chosen preset needs an account id. | Send the account id. |
| `invalid_path_template` | 400 | Bad path template. Carries `allowed_tokens` and an `example`. | Use only `allowed_tokens`. |
| `too_many_rules` | 400 | Per-key routing-rule cap. Carries `limit`. | Delete a rule first. |
| `pattern_already_routed` | 409 | The key already has a rule for that pattern. | Update the existing rule. |
| `bucket_not_found` | 404 | No such bucket on this account. | Check the id in the console. |
| `destination_in_use` | 409 | Still attached to keys. Carries `keys`. | Detach it from those keys first. |
| `destination_create_failed` | 409 | Creation failed — usually a duplicate name. | Pick another name. |
| `update_failed` | 409 | The update conflicted. | Re-read the destination and retry. |

### Everything else

Failures outside these groups — invalid parameters, unsupported formats, provider
timeouts, generation errors — return a plain `detail` string with the appropriate status
code and **no** `error` code. Do not parse codes out of that string: on
`POST /v1/ai/generate/image` and `/v1/ai/generate/video` a provider failure is passed
through as text, and any code inside it is not part of the contract. `422` bodies come from request validation and carry FastAPI's
own `detail` array of per-field errors, which is worth logging verbatim.

### Example Error Responses

Live shapes, captured against the production API. The status code is the reliable signal;
`detail` is a string for most failures and an object for the ones that carry context.

**400 Bad Request** — a hand-checked parameter:

```json
{ "detail": "prompt is required" }
```

**401 Unauthorized** — no credential, or one we do not recognise:

```json
{ "detail": "Missing Authorization header" }
```

```json
{ "detail": "Invalid API key" }
```

**402 Payment Required** — out of money. Every out-of-funds refusal in the API looks like
this, and every amount in it is USD. Full treatment in
[402 Payment Required](#_402-payment-required):

```json
{
  "detail": {
    "error": "insufficient_funds",
    "message": "Insufficient funds: this request costs $0.045000 but your balance is $0.002000. Top up your wallet with at least $0.043000 to continue. The FOTOhub API is prepaid: no credits or subscription plan can pay for API usage.",
    "required_usd": 0.045,
    "balance_usd": 0.002,
    "shortfall_usd": 0.043,
    "currency": "USD",
    "charged": false,
    "topup_url": "https://fotohub.app/console/wallet"
  }
}
```

Resource caps are a `403` with a different code, and topping up will not clear them:

```json
{
  "detail": {
    "error": "plan_gate_exceeded",
    "message": "Your plan (developer) allows up to 3 S3 buckets",
    "current": 3,
    "limit": 3,
    "tier": "developer"
  }
}
```

**403 Forbidden** — a tier gate. `required_tiers` tells you what would clear it:

```json
{
  "detail": {
    "error": "feature_not_available",
    "message": "Feature 'output_routing' is not available on the developer tier",
    "tier": "developer",
    "required_tiers": ["startup", "business", "enterprise"]
  }
}
```

**404 Not Found** — note that an unknown *path* returns the same shape as a missing
*resource*, so a typo in the URL and a deleted object are indistinguishable from the body
alone:

```json
{ "detail": "Not Found" }
```

**409 Conflict:**

```json
{
  "detail": {
    "error": "pattern_already_routed",
    "message": "This key already has a rule for 'video/*'"
  }
}
```

**422 Unprocessable Entity** — request-model validation. `detail` is an **array**, one
entry per offending field. Log it verbatim; it is the most specific error we return:

```json
{
  "detail": [
    { "type": "missing", "loc": ["body", "name"], "msg": "Field required", "input": { "kind": 123 } },
    { "type": "string_type", "loc": ["body", "kind"], "msg": "Input should be a valid string", "input": 123 }
  ]
}
```

**429 Too Many Requests** — the body depends on which limiter fired, so read the
`Retry-After` header rather than the payload. All three shapes are listed under
[429 Too Many Requests](/api/rate-limits#_429-too-many-requests).

```json
{ "error": "Rate limit exceeded. Please try again later." }
```

**500 Internal Server Error** — deliberately generic, because exception text can carry
credentials. This is the one status that also puts the id in the body, since a bare
"Internal server error" with nothing to quote is unactionable:

```json
{
  "detail": "Internal server error",
  "request_id": "1878ab43-df35-460d-9336-9cc80d60c559"
}
```

**502 / 503 / 504** — an upstream provider failed, timed out, or is unreachable. These
carry whatever the provider path reported, as a string:

```json
{ "detail": "Provider request failed" }
```

Retry these with backoff and quote the `X-Request-Id`; the request log holds the
provider's own id for the same call.

## 402 Payment Required

The API is **prepaid**. It charges your wallet in USD per request, and nothing else can
pay for one: no subscription plan, no credit balance from your fotohub.app account, no
invoice at month end. A wallet that cannot cover a request gets a `402` before the
provider is called, so a refusal costs nothing.

Every out-of-funds refusal, on every endpoint, carries `error: "insufficient_funds"` and
the amounts behind it:

```json
{
  "detail": {
    "error": "insufficient_funds",
    "code": "insufficient_funds",
    "message": "Insufficient funds: this request costs $0.045000 but your balance is $0.002000. Top up your wallet with at least $0.043000 to continue. The FOTOhub API is prepaid: no credits or subscription plan can pay for API usage.",
    "required_usd": 0.045,
    "balance_usd": 0.002,
    "shortfall_usd": 0.043,
    "currency": "USD",
    "charged": false,
    "charged_usd": 0,
    "topup_url": "https://fotohub.app/console/wallet",
    "operation": "generate_image:seedream-5-0-260128"
  }
}
```

| Field | Meaning |
|-------|---------|
| `error` / `code` | Always `insufficient_funds`. Both keys carry the same value; `error` is the one to switch on. |
| `message` | The complete explanation, safe to show a user. Always present, even when the amounts are not. |
| `required_usd` | What this request would have cost, at the price you would have been charged. |
| `balance_usd` | Your wallet at the moment of refusal. `0` is a real value — an empty wallet, not a missing field. |
| `shortfall_usd` | `required_usd - balance_usd`: the minimum top-up that makes this exact request go through. |
| `charged` / `charged_usd` | Always `false` / `0`. Stated rather than implied — a 402 moves no money and calls no provider. |
| `topup_url` | Where to top up. Link it rather than hardcoding a path. |
| `operation` | The priced operation, usually `<action>:<model>`. Worth logging: it says which model drained the wallet. |

Because nothing was charged, the request can be retried **unchanged** once the wallet is
funded — no idempotency key needed, and no partial state to clean up.

### The storage exception

The storage endpoints bill by hourly accrual against the bytes you hold, not per request,
so there is no single amount to quote. Their 402 carries `billed: "hourly_storage"`, a
balance, and **no** `required_usd` or `shortfall_usd`:

```json
{
  "detail": {
    "error": "insufficient_funds",
    "message": "Insufficient funds: your wallet balance is $0.00. Storage is billed from the wallet every hour for the bytes you hold, so an empty wallet cannot accept new uploads. Top up your wallet to continue. The FOTOhub API is prepaid: no credits or subscription plan can pay for API usage.",
    "balance_usd": 0,
    "currency": "USD",
    "charged": false,
    "topup_url": "https://fotohub.app/console/wallet",
    "billed": "hourly_storage"
  }
}
```

So branch on `error`, treat the amounts as optional, and decode them into a nullable type.
A `float` that turns an absent `required_usd` into `0.0` reports a free request; an empty
string coerced the same way reports an empty wallet. Both are wrong, and both look like
data.

### Check before you spend

`POST /v1/billing/estimate` prices up to 100 operations without running any of them, so a
batch job can stop at the last affordable item instead of collecting a 402:

```bash
curl -s -X POST https://apis.fotohub.app/v1/billing/estimate \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"operations": [{"type": "generate_image", "model": "seedream-5-0-260128", "count": 40}]}'
```

```json
{
  "currency": "USD",
  "billing_model": "prepaid_wallet_usd",
  "total_usd": 1.26,
  "provider_cost_usd": 1.26,
  "margin": 1.0,
  "balance_usd": 0.9,
  "sufficient": false,
  "priced": true,
  "breakdown": [
    {
      "type": "generate_image",
      "model": "seedream-5-0-260128",
      "count": 40,
      "priced": true,
      "unit": "per_piece",
      "amount_usd": 1.26,
      "provider_cost_usd": 1.26,
      "pricing_verified": true,
      "breakdown": [
        { "leg": "output", "unit": "per_piece", "quantity": 40, "rate_usd": 0.0315, "amount_usd": 1.26 }
      ]
    }
  ]
}
```

Prefer the server's `sufficient` verdict to comparing the numbers yourself — it is
computed against the same wallet read the charge will use. Two things to know about it:

- An operation with no published rate comes back `priced: false` with `amount_usd: null`
  and a `reason`. `total_usd` then covers only the priced legs, top-level `priced` is
  `false`, and `sufficient` is `null` (not known) when the priced legs fit, or `false`
  when they alone cost more than the balance. See
  [the three values](/api/billing#post-v1-billing-estimate).
- `total_credits` is present and always `null`. It is a deprecated field kept for older
  SDK builds; there is no credit unit in the API. Read `total_usd`.

You also do not have to poll the balance: every billed response carries
`billing.balance_usd`, the wallet **after** that charge, so a client can warn its user
while there is still money left.

For the wallet itself — reading the balance, top-up packages, spend history — see
[Billing](/api/billing).

## Price changed (409)

A few routes let you lock in the price your user saw: send it back as `quote_credits`
and the request is refused with `409 price_changed`, before anything is charged, when the
price is no longer that figure. Leave `quote_credits` out and no check is made. Which
routes take it and where the figure comes from: [Confirmed prices](/api/billing#confirmed-prices).

**Upscale Pro** — `POST /v1/upscale/pro/video`, and `POST /v1/video/upscale` with
`"quality": "pro"`. The price is measured on the downloaded file, so the check runs after
the file is measured. It is one-sided: only a **higher** price is refused; a lower one is
charged as measured.

```json
{
  "detail": {
    "error": "price_changed",
    "message": "The price changed since it was shown: this video is longer or larger than quoted. Check the new price. Your wallet was not charged for this request.",
    "quoted_credits": 2.4,
    "current_credits": 3.6,
    "billed_seconds": 6
  }
}
```

**AI video** — `POST /v1/video/generations`, `/v1/video/avatar`, `/v1/video/dub` (for a
dub, `quote_credits` is the total across all languages). Refused when your figure is more
than 0.5 credit away from the current price, in either direction. `quote_credits` must be
a JSON number: any other value (a word, an object) is rejected by request validation with
`422`. Send a finite, non-negative number; `NaN` and `Infinity` are not valid JSON and are
not supported.

```json
{
  "detail": {
    "error": "price_changed",
    "quoted_credits": 10.0,
    "current_credits": 12.5,
    "message": "The price changed since it was shown. Check the new price; you were not charged."
  }
}
```

**Recovering:** show `current_credits` (on Upscale Pro you can also quote again), let the user confirm, and resend
the same request with the new figure in `quote_credits`. On the AI video routes keep the
same `request_id`: a 409 creates no job, so the retry is a first run, and any later retry
with that id returns that job instead of starting and billing a second one.

## Pricing not configured (424 / 503)

A video model whose price is missing on our side is refused, never billed at a guessed
price. How it reaches you depends on how you pay.

**With an API key** (wallet), on `POST /v1/ai/generate/video` the condition is found after
the wallet was charged, so the charge is reversed and you get a `424` whose `detail` is a
**string** that contains `PRICING_NOT_CONFIGURED` and ends with
`Your wallet was not charged for this request.` To recognise it: status `424` and the
substring `PRICING_NOT_CONFIGURED` in `detail`. Any other `424` is an ordinary provider
failure (also refunded).

**Over an MCP (OAuth) connection**, which pays from plan credits first, the price is read
before any money moves and the request is refused with a `503` whose `detail` is an object:

```json
{
  "detail": {
    "code": "PRICING_NOT_CONFIGURED",
    "message": "This model has no video price configured. You were not charged."
  }
}
```

Here the code is in `detail.code`, not `detail.error`. Handle both forms the same way:
this model cannot be bought right now, so pick another model or retry much later.

```python
def pricing_not_configured(res) -> bool:
    detail = res.json().get("detail")
    if res.status_code == 424 and isinstance(detail, str):
        return "PRICING_NOT_CONFIGURED" in detail          # API key: refunded 424
    if res.status_code == 503 and isinstance(detail, dict):
        return detail.get("code") == "PRICING_NOT_CONFIGURED"  # MCP (OAuth): 503
    return False
```

## URL refused (400)

On the routes listed under [Media URLs](#media-urls), every URL you pass for us to download
or forward is checked before anything is charged.
It must be:

- `https://` (plain `http://` is refused);
- on the default port, 443 — a URL with any other port is refused;
- free of credentials (`https://user:pass@host/...` is refused) and of control characters
  or backslashes;
- on a host whose DNS answers are all public addresses (private, loopback, link-local and
  internal names are refused).

Links to your own FOTOhub storage and to `static.fotohub.app` always pass. A `data:` URI
is not a network address and is not checked by this rule; whether a given field accepts
one is up to the route.

```json
{
  "detail": {
    "error": "url_blocked",
    "field": "image_url",
    "charged": false,
    "message": "image_url must be a public https URL. Your wallet was not charged for this request."
  }
}
```

`field` names the parameter that failed; for a list it carries the index
(`image_urls[2]`, `clip_urls[0]`). The URL is never echoed back, so log it on your side if
you need it.

## Retry Strategies

| Status | Retry? | How |
|--------|--------|-----|
| `400`, `401`, `402`, `403`, `404`, `422` | No | Fix the request, the key or the wallet first. |
| `409` with `Retry-After` | Yes | Your first call with that idempotency key is still running. Wait, resend with the same key. |
| `409` `order_outcome_unknown` | After checking | The service was restarted while it worked on your call. Look at your results and your usage first; see [Idempotency Keys](#idempotency-keys). |
| `410` `answer_not_kept` | No | The first call with this key ran and its answer is gone. Order again with a new key. |
| `429` | Yes | Wait for `Retry-After`. |
| `500` `charged_result_unavailable` | Yes | Same `X-Idempotency-Key` only. |
| `500`, `502`, `503`, `504`, timeout | Yes | Exponential backoff, same `X-Idempotency-Key`. |

Both SDKs already do this: three retries by default with one idempotency key per call.

### Implementation — Retry with Exponential Backoff

::: code-group

```python [Python]
import os
import time
import uuid

import requests


def post(path: str, payload: dict, attempts: int = 4) -> dict:
    headers = {
        "Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}",
        "X-Idempotency-Key": str(uuid.uuid4()),  # one key for all attempts
    }
    for attempt in range(attempts):
        res = requests.post(f"https://apis.fotohub.app{path}", json=payload,
                            headers=headers, timeout=300)
        in_flight = res.status_code == 409 and "Retry-After" in res.headers
        if res.status_code not in (429, 500, 502, 503, 504) and not in_flight:
            res.raise_for_status()
            return res.json()
        time.sleep(float(res.headers.get("Retry-After", 2 ** attempt)))
    res.raise_for_status()
    raise RuntimeError("still failing after retries")


print(post("/v1/ai/generate/image",
           {"model": "seedream-5-0-260128", "prompt": "a green apple"}))
```

```typescript [TypeScript]
async function post(path: string, payload: unknown, attempts = 4): Promise<unknown> {
  const headers = {
    Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
    "Content-Type": "application/json",
    "X-Idempotency-Key": crypto.randomUUID(), // one key for all attempts
  };
  let res!: Response;
  for (let attempt = 0; attempt < attempts; attempt++) {
    res = await fetch(`https://apis.fotohub.app${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const inFlight = res.status === 409 && res.headers.has("retry-after");
    if (![429, 500, 502, 503, 504].includes(res.status) && !inFlight) break;
    const wait = Number(res.headers.get("retry-after") ?? 2 ** attempt);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
  }
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

console.log(await post("/v1/ai/generate/image", { model: "seedream-5-0-260128", prompt: "a green apple" }));
```

:::

## Rate Limit Handling

When you receive a `429` response, the server includes a `Retry-After` header indicating how many seconds to wait before retrying. Always respect this value rather than using arbitrary delays.

### Rate Limit Response Headers

| Header | Description |
|--------|-------------|
| `Retry-After` | Number of seconds to wait before retrying. The only header on **every** 429 |
| `X-RateLimit-Limit` | Maximum number of requests allowed in the current window |
| `X-RateLimit-Remaining` | Number of requests remaining in the current window |
| `X-RateLimit-Reset` | Unix timestamp when the rate limit window resets |
| `X-Request-Id` | Our identifier for this call — quote it in support tickets |

The `X-RateLimit-*` trio is absent when the per-endpoint limiter fires, because it
refuses the request before anything has resolved which key or tier is calling.

### Example Rate Limit Response

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 60
Content-Type: application/json
X-Request-Id: ac786e3b-a048-409b-84f2-6e4c95f4984f
Access-Control-Expose-Headers: X-Request-Id, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-Tier, Retry-After

{ "error": "Rate limit exceeded. Please try again later." }
```

## Idempotency Keys

To safely retry requests without risking duplicate charges or duplicate generations, include the `X-Idempotency-Key` header. If a request with the same key is received within 24 hours, the API returns the original cached response without re-executing the operation.

::: tip Using an SDK? This is already handled
The Python and TypeScript SDKs retry automatically (three attempts by default),
which is exactly the situation this header exists for. From version **1.10.0**
they mint one key per logical call and reuse it across that call's retries, so
a timeout arriving after a render already started is replayed rather than
charged again. Nothing to pass — but do upgrade if you are below 1.10.0.

Two separate calls always get two different keys, even with identical
arguments: asking twice means you want two generations.
:::

### Rules

::: warning Important
- Keys must be unique per distinct operation (use UUIDs).
- Keys expire after 24 hours.
- Same key + **different** request body = `422`. The key is not reused for a new
  request, and the earlier response is not returned in its place — silently
  answering a new prompt with an old image would be indistinguishable from a bug.
- Keys are scoped to your API key — different API keys can use the same idempotency key independently. The
  [producer models](/api/models#producer-models) are the exception: their keys are scoped to your account, so a
  repeat from another key of the same account is also charged once.
- Only applicable to mutating operations (POST, PUT, PATCH). GET requests are naturally idempotent.
- Applies to the calls that spend money: `/v1/ai/*`, `/v1/images/*`,
  `/v1/video/*`, `/v1/shorts/*`, `/v1/story/*`, `/v1/generate/*`, `/v1/audio/*`,
  `/v1/voice/*`, `/v1/vision/*`, `/v1/upscale/*`, `/stability/*`,
  `/v1/embeddings`, `/v1/search/web` and `/v1/storage/s3/buy`. Streaming
  endpoints are excluded, because a buffered stream could not be replayed and
  would have to be held back in full before the first byte reached you:
  `/v1/ai/chat/*`, `/v1/ai/agent/stream`, `/v1/ai/gabriel/*` and
  `/v1/story/generate`.
- Speech from `/v1/ai/tts/*` is replayed as the same recording, with the same
  cost headers.
- A repeated `/v1/storage/s3/buy` names the bucket you bought, but not its
  secret access key: that is shown once and stored nowhere. Create a new one
  with `POST /v1/storage/s3/buckets/{bucket_id}/regenerate-keys`.
:::

### Responses

| Situation | Status | What it means |
|-----------|--------|---------------|
| First request with this key | normal response | The operation ran and was charged once. |
| Repeat, first one finished | original response + `Idempotent-Replay: true` | Replayed from cache. Nothing was charged again. |
| Our billing system did not answer | `503` `charge_not_sent` + `Retry-After` | Nothing was charged, neither plan credits nor your wallet. Repeat the request with the same key. |
| Repeat, first one still running | `409` + `Retry-After` | Your original call is in flight. Retry shortly to collect its result; the operation is charged once. |
| Repeat, the service was restarted during the first one, or the answer to its charge was lost | `409` `order_outcome_unknown`, no `Retry-After` | Nobody can say whether the first call was carried out. Check your results and your usage. If the result is not there, order it again with a new key. The key of the first call stays taken for its 24 hours, so no automatic retry can place it a second time; see below. |
| Repeat, first one finished, its answer is no longer kept | `410` `answer_not_kept` | The operation ran and is not run again under this key. Rare: it can happen to very large answers. To order again, use a new key. |
| Same key, different body | `422` | Use a new key for a new request. |
| First attempt failed (4xx/5xx) | the error | Nothing is cached, so the same key can be retried freely. |
| First attempt charged, then failed | `500` `charged_result_unavailable` | The operation was paid for. The same key replays this answer without a second charge; a new key would be charged again. See [Service availability and charged results](#service-availability-and-charged-results). |

The `Idempotent-Replay: true` response header is how you tell a replay from a
fresh, separately charged execution without comparing bodies.

The body of `order_outcome_unknown` carries the code in both places where our error
responses keep it:

```json
{
  "detail": { "code": "order_outcome_unknown", "message": "The server stopped while …" },
  "error": { "code": "order_outcome_unknown", "message": "The server stopped while …" }
}
```

It is an answer, not a request to wait, so do not put it into an automatic retry loop. A
restart that leaves a call behind is rare: running calls are finished before the service stops.

The call is never carried out again under this key, so one key cannot pay twice. To order
again, use a new key. When both objects also carry a `request_id`, the first call may have been
charged. Plan credits taken for a call without a result come back by themselves as soon as our
billing system answers, usually within minutes. If a charge to your wallet has neither a result
nor a refund, send that `request_id` to support.

### Failed calls that are safe to repeat

A failed `/v1/ai/generate/sfx`, `/v1/ai/generate/speech` or `/v1/ai/generate/music` call may
carry the response header `X-Order-Outcome: failed`. It means that nothing of the call was left
behind: no charge stands and no work is waiting anywhere. You can place it again right away,
with the same key or a new one. While a charge of the failed call has not come back yet, the
header is missing and the same key returns the same answer. Without the header, treat a `502`
or `504` as described above. The header is sent only for calls with an `X-Idempotency-Key`.

## Request ID for Support

Every response carries an `X-Request-Id` header holding a UUID that identifies that
one call in our request log:

```http
X-Request-Id: 1878ab43-df35-460d-9336-9cc80d60c559
```

It is on **every** response, including the two that never reach your handler: a
`429` from the rate limiter and a `500`. Read it from the headers rather than the
body — the body carries `request_id` only on a `500`, where the message is
deliberately generic and there is nothing else to quote:

```json
{
  "detail": "Internal server error",
  "request_id": "1878ab43-df35-460d-9336-9cc80d60c559"
}
```

Every other error returns just `detail`:

```json
{ "detail": "prompt is required" }
```

A few properties worth relying on:

- **We mint it, always.** An `X-Request-Id` you send on the way in is ignored, so
  the value coming back is never the one you supplied. Use your own header (or an
  idempotency key) if you need to correlate with your own logs.
- **One id per HTTP call**, not per job. For a long generation, the id identifies
  the submit or the poll you made — the job itself is tracked by its `job_id`.
- **It is readable from browser JavaScript.** `X-Request-Id` is listed in
  `Access-Control-Expose-Headers`, along with `X-RateLimit-*`, `X-Tier` and
  `Retry-After`.

You can look an id up yourself in the developer console under **Logs** — paste it
into the request-id box. That search ignores the selected time range, so an id
from an old ticket still resolves. Requests made before this header existed have
no id recorded, and show an em dash rather than a fabricated value.

When contacting support, include:
1. The `X-Request-Id`
2. Timestamp of the request
3. The endpoint and parameters used

## Error Handling Best Practices

- Branch on the HTTP status first, then on `detail.error` (or `detail.code`) when `detail` is an object.
- Log `X-Request-Id` with every failed call.
- Send `X-Idempotency-Key` on every call that costs money and that you may retry.
- Give video, 3D and large image calls a long HTTP timeout, or use the job endpoints.
- A switched-off model answers `400` `model_not_available`; keep the model id in configuration.

## Related APIs

- [Rate Limits](/api/rate-limits)
- [Billing](/api/billing)
- [SDK error classes: Python](/sdk/python#errors-and-exceptions) · [TypeScript](/sdk/typescript#errors)
