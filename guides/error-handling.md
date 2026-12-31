# Error Handling Guide

Build resilient applications that gracefully handle failures, rate limits, and transient errors from the FOTOhub API.

::: info Production Essentials
Every production integration should implement: (1) signature verification, (2) exponential backoff with jitter, (3) circuit breaker pattern, and (4) per-error-code recovery. This guide covers all four with complete code examples.
:::

---

## Error Response Format

The API is FastAPI, so every error sits under a single `detail` key -- there is
**no** `{"error": {"code", "message", "status", "retry_after", "request_id"}}`
envelope. `detail` is a plain string for most failures, and an object (or, on
`422`, an array) for the handful that carry structured context:

```json
{
  "detail": {
    "error": "insufficient_funds",
    "message": "Insufficient funds: this request costs $0.045 but your balance is $0.002. Top up at least $0.043 to continue.",
    "required_usd": 0.045,
    "balance_usd": 0.002,
    "shortfall_usd": 0.043,
    "topup_url": "https://fotohub.app/console/wallet"
  }
}
```

| Field | Type | Always present | Description |
|-------|------|-----------------|-------------|
| `detail` | string \| object \| array | Yes | The only field most endpoints return. A string for simple failures; an object for the ones with context; an array of `{type, loc, msg, input}` on a `422`. |
| `detail.error` | string | No | Machine-readable code in snake_case, only on the specific endpoints listed in [Error Codes Reference](/api/errors#error-codes-reference). Most failures — 400, 401, and every 5xx — carry none. |
| `detail.message` | string | No | Human-readable description, where `detail` is an object. |
| `request_id` | string | Only on `500` | Present as the `X-Request-Id` **response header** on every call; only duplicated into the body on a `500`. Prefer the header. |

For the full, endpoint-by-endpoint catalog of which status carries which shape, see [Error Handling reference](/api/errors).

---

## Error Codes Reference

There is no universal code catalog spanning every status the way a REST API with a single envelope would have. The codes that do exist, grouped by what they refuse, live in [`/api/errors`](/api/errors#error-codes-reference) — this guide does not duplicate that table, because a stale copy here would drift from it. The load-bearing fact for building a client is simpler than a catalog:

| Status | Has an `error` code? | Recovery |
|--------|----------------------|----------|
| `400` | Usually not — plain string in `detail`. A refused media URL is the exception: `error: "url_blocked"` with the `field` that failed. | Fix the request. Log `detail` for the reason; for `url_blocked`, host the file at a public `https` URL. |
| `401` | No — plain string in `detail` | Check the API key; see [Authentication](/api/authentication#error-responses). |
| `402` | **Yes**, always `insufficient_funds` | Top up. |
| `403` | Sometimes — `insufficient_scope`, `api_access_required`, `feature_not_available`, `plan_gate_exceeded`, and a few others are structured; an IP-allowlist 403 is a plain string. | Depends on the code — see the reference. |
| `404` | No — plain string | Verify the id/path. |
| `409` | Sometimes — `price_changed` when the price you confirmed with `quote_credits` moved; a few resource conflicts carry their own code. | For `price_changed`: show `current_credits`, resend with the new figure. Nothing was charged. |
| `422` | No — FastAPI's own array of `{type, loc, msg, input}` | Log the array; `loc` names the offending field. |
| `429` | Sometimes — the per-key limiter's body has `error: "rate_limit_exceeded"`; the earlier gateway limiter's body has no `detail` wrapper at all (`{"error": "Rate limit exceeded..."}`, a plain string, not an object). | Respect `Retry-After`. |
| `5xx` | Usually not — plain string, the same shape for a timeout, an overloaded model, or a malformed upstream response. A video model with no configured price answers a refunded `424` with `PRICING_NOT_CONFIGURED` in the `detail` text (API key), or `503` with `detail.code: "PRICING_NOT_CONFIGURED"` (MCP OAuth). | Retry with backoff; branch on the HTTP status, not on parsed text. For `PRICING_NOT_CONFIGURED`, switch model or retry much later. |

Always branch on the **HTTP status code** first. Only read `detail.error` where the reference above says a given status/route actually carries one.

---

## Basic Error Handling

::: code-group

```python [Python]
from fotohub import (
    AuthError,
    FotoHub,
    FotoHubError,
    InsufficientFundsError,
    RateLimitError,
)

client = FotoHub()  # reads FOTOHUB_API_KEY

try:
    result = client.generate_image("a red bicycle", model="seedream-5-0-260128")
except AuthError:
    print("Check the API key")
except InsufficientFundsError as e:
    print(f"Top up at least ${e.shortfall_usd}")
except RateLimitError as e:
    print(f"Retry after {e.retry_after}s")
except FotoHubError as e:
    print(e.status_code, e.message)
```

```typescript [TypeScript]
import {
  AuthenticationError,
  FotoHub,
  FotoHubError,
  InsufficientCreditsError,
  RateLimitError,
} from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

try {
  await client.generateImage({ prompt: "a red bicycle", model: "seedream-5-0-260128" });
} catch (e) {
  if (e instanceof AuthenticationError) console.error("Check the API key");
  else if (e instanceof InsufficientCreditsError) console.error("Top up the wallet");
  else if (e instanceof RateLimitError) console.error(`Retry after ${e.retryAfter}s`);
  else if (e instanceof FotoHubError) console.error(e.message);
  else throw e;
}
```

:::

## Exponential Backoff with Jitter

The SDKs already retry. For direct HTTP calls, retry only `429` and `5xx`, honour `Retry-After`,
and reuse one idempotency key:

```python
import os
import random
import time
import uuid

import requests


def post(url: str, payload: dict, attempts: int = 4) -> requests.Response:
    headers = {
        "Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}",
        "X-Idempotency-Key": str(uuid.uuid4()),
    }
    for attempt in range(attempts):
        res = requests.post(url, json=payload, headers=headers, timeout=300)
        if res.status_code not in (429, 500, 502, 503, 504):
            return res
        time.sleep(float(res.headers.get("Retry-After", 2 ** attempt)) + random.random())
    return res
```

## Circuit Breaker Pattern

When a model keeps failing, stop calling it for a while instead of queueing more requests.

```python
import time


class CircuitBreaker:
    def __init__(self, threshold: int = 5, cooldown: float = 30):
        self.threshold, self.cooldown = threshold, cooldown
        self.failures, self.opened_at = 0, 0.0

    def allow(self) -> bool:
        return self.failures < self.threshold or time.monotonic() - self.opened_at >= self.cooldown

    def record(self, ok: bool) -> None:
        self.failures = 0 if ok else self.failures + 1
        if self.failures >= self.threshold:
            self.opened_at = time.monotonic()
```

## SDK Built-In Retry Configuration

Both SDKs retry three times with exponential backoff. You can set the number of retries and the
timeout; the backoff curve is not configurable.

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(max_retries=3, timeout=120.0)  # seconds
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({
  apiKey: process.env.FOTOHUB_API_KEY!,
  maxRetries: 3,
  timeout: 60_000, // milliseconds
});
```

:::

## Per-Error Recovery Strategies

### Rate Limit (429) — Respect retry_after

Wait for `Retry-After` (`retry_after` / `retryAfter` on the SDK exception), then send the same
request. Limits are listed in [Rate Limits](/api/rate-limits).

### Model Unavailable (502/503/504) — Fallback Model

A provider failure raises `ServerError`; there is no separate code for it. Try another model if you
can accept a different look.

```python
from fotohub import FotoHub, ServerError

client = FotoHub()


def generate_with_fallback(prompt: str):
    for model in ["seedream-5-0-260128", "grok-imagine-image", "flux-2-pro"]:
        try:
            return client.generate_image(prompt, model=model)
        except ServerError:
            continue
    raise RuntimeError("No model answered")
```

### Insufficient Funds (402) — Graceful Degradation

Nothing was charged for the refused call. Stop the queue, tell whoever can top up, and resume
afterwards. `shortfall_usd` says how much is missing for that one request.

### Timeout (504) — Simplify Request

A client timeout does not mean the work stopped. Resend with the same idempotency key, or for video
poll the job you already have. For long work, prefer the async video call over waiting on one
request.

### Price Changed (409) — Re-confirm, Then Resend

Only happens when you sent `quote_credits` (see [Confirmed prices](/api/billing#confirmed-prices)).
The refused call charged nothing. Show the new price, and resend with it once the user
accepts; on the AI video routes keep the same `request_id`.

```python
import requests

def start_with_confirmed_price(url, headers, body, confirm):
    """`confirm(new_price) -> bool` asks your user; `body` carries quote_credits."""
    res = requests.post(url, headers=headers, json=body)
    detail = res.json().get("detail") if res.status_code == 409 else None
    if isinstance(detail, dict) and detail.get("error") == "price_changed":
        new_price = detail["current_credits"]
        if not confirm(new_price):
            return None                       # user declined; nothing was charged
        body = {**body, "quote_credits": new_price}   # same request_id, new figure
        res = requests.post(url, headers=headers, json=body)
    res.raise_for_status()
    return res.json()
```

### URL Refused (400 `url_blocked`) — Fix the Link, Do Not Retry

Every URL you pass must be public `https` on port 443, without credentials, on a host
that resolves only to public addresses. Retrying the same URL gets the same answer.
`detail.field` names the parameter (with the list index, e.g. `image_urls[2]`); the URL is
not echoed, so log it yourself. Nothing was charged.

```python
res = requests.post("https://apis.fotohub.app/v1/images/enhance", headers=headers,
                    json={"image_url": source_url})
detail = res.json().get("detail") if res.status_code == 400 else None
if isinstance(detail, dict) and detail.get("error") == "url_blocked":
    log.warning("refused %s=%s", detail["field"], source_url)
    # upload the file somewhere public over https (or to your FOTOhub storage) and retry
```

Full rules: [URL refused (400)](/api/errors#url-refused-400).

### Pricing Not Configured (424 / 503) — Switch Model

`PRICING_NOT_CONFIGURED` means a video model cannot be bought right now because its price
is missing on our side. It comes in two forms:

- **API key:** `424` whose `detail` is a string containing `PRICING_NOT_CONFIGURED`. The
  wallet charge was reversed, and the text ends with
  `Your wallet was not charged for this request.`
- **MCP (OAuth) connection:** `503` with `detail.code: "PRICING_NOT_CONFIGURED"`, refused
  before anything is charged.

It does not clear in seconds, so fall back to another model instead of backing off on the
same one. Check for both forms:

```python
def pricing_not_configured(res) -> bool:
    detail = res.json().get("detail")
    if res.status_code == 424 and isinstance(detail, str):
        return "PRICING_NOT_CONFIGURED" in detail
    if res.status_code == 503 and isinstance(detail, dict):
        return detail.get("code") == "PRICING_NOT_CONFIGURED"
    return False

res = requests.post("https://apis.fotohub.app/v1/ai/generate/video", headers=headers,
                    json={"model": "kling-3.0", "prompt": prompt, "duration": 5})
if pricing_not_configured(res):
    res = requests.post("https://apis.fotohub.app/v1/ai/generate/video", headers=headers,
                        json={"model": "seedance-2-0-pro", "prompt": prompt, "duration": 5})
```

---

## Idempotency

The `X-Idempotency-Key` header makes a retry safe: the same key within 24 hours returns the first
response instead of running and charging again.

### With an SDK: automatic

The SDKs create one key per call and reuse it on their own retries. Two separate calls get two keys.

### Calling the API directly

```bash
IDEM_KEY=$(uuidgen)

curl -X POST https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -H "X-Idempotency-Key: $IDEM_KEY" \
  -d '{"prompt": "Product photo", "model": "seedream-5-0-260128"}'
```

A replayed response carries `Idempotent-Replay: true`. While the first call is still running you get
`409` with `Retry-After`; the same key with a different body is `422`. It works on every call that is
charged when you send it, speech included; chat is not covered. Details: [Idempotency Keys](/api/errors#idempotency-keys).

## Logging Best Practices

Log the status code, the `detail` and the `X-Request-Id` response header. On a `500` the id is also
in the body, which the Python SDK exposes as `response_body`.

```python
import logging

from fotohub import FotoHub, FotoHubError

logger = logging.getLogger("fotohub")
client = FotoHub()

try:
    client.generate_image("a red bicycle", model="seedream-5-0-260128")
except FotoHubError as e:
    logger.error("API error %s: %s %s", e.status_code, e.message, e.response_body)
```

## Rate Limits

See [Rate Limits](/api/rate-limits) for the key, endpoint and tier limits and their headers.

## Related

- [Batch Processing Guide](/guides/batch-processing)
- [Errors reference](/api/errors)
