# Usage & Analytics

Get comprehensive usage analytics for your account — request volumes, USD spend, model consumption, and cost breakdowns by endpoint, model, and time period.

FOTOhub operates on a **prepaid USD wallet model**. All usage is billed directly in USD against your prepaid wallet (`wallet.balance_usd` in `GET /v1/billing/balance`) at transparent 1:1 pass-through rates — no synthetic credit conversion, no currency exchange fees, no subscription token quotas.

---

## GET /v1/usage

Returns an analytics snapshot for the authenticated account: the **last 30 days**,
aggregated over the whole window.

**Authentication:** `Authorization: Bearer <api_key>` (or a session token).

The endpoint takes **no query parameters**. The window is fixed; for other
windows, filters or per-request rows use
[`GET /v1/console/logs`](/api/console-api#request-logs) and
[`GET /v1/console/overview`](/api/console-api#get-account-overview).

### Response Structure

```json
{
  "subscription": null,
  "keys": [
    { "id": "6f0c...", "name": "Production", "key_prefix": "fh_live_ab12", "status": "active",
      "requests_total": 1820, "last_used_at": "2026-12-18T21:04:11Z" }
  ],
  "period": { "from": "2026-11-19T09:00:00Z", "to": "2026-12-19T09:00:00Z", "complete": true },
  "totals": {
    "totalRequests": 1820,
    "totalTokens": 412000,
    "requestTokens": 160000,
    "responseTokens": 252000,
    "unmeasuredTokenEvents": 1210,
    "currency": [{ "currency": "USD", "amount": 84.210311 }],
    "costUsd": 84.210311,
    "costUsdEvents": 1795,
    "credits": 0.0,
    "creditEvents": 0,
    "unknownCostEvents": 25
  },
  "daily": [
    { "date": "2026-12-18", "requests": 64, "totalTokens": 9000,
      "costByCurrency": { "USD": 2.91 }, "costUsd": 2.91, "credits": 0.0, "unknownCostEvents": 1 }
  ],
  "topEndpoints": [{ "endpoint": "/v1/ai/generate/image", "count": 1400 }],
  "topModels": [{ "modelId": "seedream-5-0-260128", "count": 1100 }],
  "latestEvents": [
    { "created_at": "2026-12-18T21:04:11Z", "endpoint": "/v1/ai/generate/image",
      "model_id": "seedream-5-0-260128", "request_tokens": null, "response_tokens": null,
      "cost": 0.0396, "currency": "USD", "cost_usd": 0.0396, "credits_charged": null,
      "status": "success" }
  ]
}
```

### Response Fields

| Field | Description |
|:---|:---|
| `subscription` | Legacy subscription row, or `null` (the API is prepaid; most accounts have none) |
| `keys` | Your API keys with their lifetime counters (`requests_total`, `tokens_total`) |
| `period` | `from` / `to` of the window. `complete: false` means the window had more events than the analytics scan reads, so the totals are a **lower bound** |
| `totals.totalRequests` | Requests in the window |
| `totals.totalTokens`, `requestTokens`, `responseTokens` | Tokens, only for calls that measure them |
| `totals.unmeasuredTokenEvents` | Calls with no token count (image, video, audio…). Their `0` tokens mean "not measured", not "free" |
| `totals.costUsd` | USD charged in the window. **`null` = unknown** (no event carried a USD amount) — never read it as `$0` |
| `totals.costUsdEvents` | How many events the USD total is built from |
| `totals.currency` | `[{"currency": "USD", "amount"}]`, or `[]` when `costUsd` is `null`. USD is the only currency |
| `totals.credits`, `creditEvents` | Legacy credit amounts, reported **separately** from money, and how many events carry them |
| `totals.unknownCostEvents` | Events with neither a USD amount nor credits. Not zero-cost — their cost is unknown |
| `daily[]` | Per day: `requests`, `totalTokens`, `costUsd` (`null` = unknown), `costByCurrency` (`{"USD": …}` or `{}`), `credits`, `unknownCostEvents` |
| `topEndpoints[]` / `topModels[]` | Top 5 by request count (`count`) |
| `latestEvents[]` | The 20 newest calls. `cost_usd` and `credits_charged` are separate; `cost` / `currency` repeat `cost_usd` / `"USD"` for older clients and are `null` when unknown |

::: warning Unknown is not zero
Before the December 2026 API update, `totals.currency` could list credit
amounts under a currency label and missing costs were summed as `0`. Now money
is USD only, credits are separate, and anything unknown is `null` with a count
(`unknownCostEvents`). Show "unknown" in your UI, not `$0.00`.
:::

If the usage data cannot be read the endpoint answers **503**
`dependency_unavailable` with `Retry-After: 5` — see
[Errors](/api/errors). A `200` always reflects real data.

---

## Code Examples

### Python

```python
import httpx

data = httpx.get(
    "https://apis.fotohub.app/v1/usage",
    headers={"Authorization": "Bearer fh_live_your_api_key"},
    timeout=30,
).json()

totals = data["totals"]
spent = totals["costUsd"]
print("Spent (30 days):", f"${spent:.2f}" if spent is not None else "unknown")
if totals["unknownCostEvents"]:
    print(f"  + {totals['unknownCostEvents']} calls with unknown cost")
if not data["period"]["complete"]:
    print("  (partial window - totals are a lower bound)")

for day in data["daily"][-7:]:
    cost = day["costUsd"]
    print(f"  {day['date']}: {day['requests']} requests -> "
          + (f"${cost:.4f}" if cost is not None else "unknown"))
```

### TypeScript

```typescript
const res = await fetch('https://apis.fotohub.app/v1/usage', {
  headers: { Authorization: 'Bearer fh_live_your_api_key' },
});
if (res.status === 503) {
  // dependency_unavailable: not an empty account - retry after Retry-After seconds
  throw new Error(`usage unavailable, retry in ${res.headers.get('Retry-After')} s`);
}
const data = await res.json();

const spent: number | null = data.totals.costUsd;
console.log(`Spent (30 days): ${spent === null ? 'unknown' : '$' + spent.toFixed(2)}`);

const chartData = data.daily.map((d: { date: string; requests: number; costUsd: number | null }) => ({
  date: d.date,
  requests: d.requests,
  cost: d.costUsd, // keep null as a gap in the chart, not 0
}));
```

### cURL

```bash
curl -s "https://apis.fotohub.app/v1/usage" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  | jq '{spent_usd: .totals.costUsd, unknown: .totals.unknownCostEvents,
         requests: .totals.totalRequests, complete: .period.complete}'
```

---

## Usage Events Schema

Each entry in `latestEvents[]` is one API call:

| Field | Type | Description |
|:---|:---|:---|
| `created_at` | timestamp | When the call was made (ISO 8601 UTC) |
| `endpoint` | string | API path called (e.g. `/v1/ai/generate/image`) |
| `model_id` | string | AI model used (e.g. `seedream-5-0-260128`) |
| `request_tokens` / `response_tokens` | integer \| null | Tokens, `null` when the call does not measure them |
| `cost_usd` | number \| null | USD charged for this call; `null` = unknown |
| `credits_charged` | number \| null | Legacy credits, separate from money |
| `cost` / `currency` | number \| null / `"USD"` \| null | Same as `cost_usd`, kept for older clients |
| `status` | string | Outcome recorded for the call |

::: info Need latency or a request id?
`/v1/usage` events carry no latency. [`GET /v1/console/logs`](/api/console-api#request-logs)
reports `latency_ms`, `generation_ms`, `transfer_ms` and `request_id` per request.
:::

---

## Per-Model Cost Reference

Use the usage analytics to identify your highest-cost models. Typical unit costs:

| Category | Model | Typical Cost |
|:---|:---|:---|
| Image Generation | `seedream-5-0-260128` | $0.045/image |
| Image Generation | `flux-2-pro` | $0.030/image |
| Image Generation | `gpt-image-1` | $0.040/image |
| Video Generation | `seedance-2-0-pro` (5s) | $0.240/clip |
| Video Generation | `kling-v2-1` (5s) | $0.130/clip |
| Chat | `gpt-5.6-terra` | $0.002/1K tokens in |
| Audio/Music | `music-minimax` (30s) | $0.015/generation |
| 3D Generation | `fh-3d-pro` | $0.120/model |
| Lip-Sync | `musetalk` (5s video) | $0.080/video |

::: tip Cost Optimization
`topModels` ranks by request count; for spend per model use `by_model` in [`GET /v1/console/overview`](/api/console-api#get-account-overview). Video generation typically dominates due to per-clip pricing. Use shorter clips or reduce `num_images` in batch jobs to reduce spend.
:::

---

## Wallet Balance Monitoring

### Low Balance Webhook Alert

There is no proactive "balance dropped below $X" event on the API wallet — the
closest real signal is `billing.insufficient_funds`, which fires reactively, the
moment a request is actually rejected for lack of funds. Register a webhook for it:

```python
import httpx
import os

# Register a webhook that fires when a request is rejected for insufficient funds
httpx.post(
    "https://apis.fotohub.app/v1/console/webhooks",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    json={
        "name": "Low balance alert",
        "url": "https://api.yourapp.com/webhooks/fotohub",
        "events": ["billing.insufficient_funds"],
    }
)
```

The webhook secret used to verify deliveries (`X-FotoHub-Signature`) is returned
**once**, in the response body of this `POST` call — store it immediately. `billing.insufficient_funds`
fires when a request is rejected because the wallet cannot cover it (a `402`); for
an early warning before you hit $0, poll `GET /v1/billing/balance` on a schedule instead
(see Programmatic Balance Guard below).

### Programmatic Balance Guard

```python
import httpx
import os

API_KEY = os.environ["FOTOHUB_API_KEY"]
BASE = "https://apis.fotohub.app"
HEADERS = {"Authorization": f"Bearer {API_KEY}"}

def check_balance_before_job(estimated_cost_usd: float) -> bool:
    """Return True if wallet has enough funds for the operation."""
    balance = httpx.get(f"{BASE}/v1/billing/balance", headers=HEADERS).json()
    available = balance["wallet"]["balance_usd"]

    if available < estimated_cost_usd:
        raise InsufficientFundsError(
            f"Wallet has ${available:.2f} USD but operation costs ~${estimated_cost_usd:.2f} USD. "
            f"Top up at https://fotohub.app/console/billing"
        )
    return True

class InsufficientFundsError(Exception):
    pass

# Usage:
check_balance_before_job(0.75)  # Shorts job costs ~$0.75
```

---

## Dashboard Integration

| Response Field | Recommended Visualization |
|:---|:---|
| `daily[]` | Time-series chart of `requests` and `costUsd` (draw `null` as a gap, not 0) |
| `topEndpoints[]` | Horizontal bar chart by `count` |
| `topModels[]` | Leaderboard by `count` |
| `latestEvents[]` | Activity log with status indicators |
| `totals.unknownCostEvents` | A visible "N calls with unknown cost" note next to the spend figure |

For the wallet gauge use `GET /v1/billing/balance`.

### Example: BI dashboard feed

```python
import os
import httpx

def fetch_analytics_for_dashboard() -> dict:
    """Fetch and normalize the 30-day usage snapshot for a BI dashboard."""
    data = httpx.get(
        "https://apis.fotohub.app/v1/usage",
        headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
        timeout=30,
    ).json()
    t = data["totals"]
    return {
        "period": data["period"],                      # includes `complete`
        "spend_usd": t["costUsd"],                      # None = unknown
        "unknown_cost_calls": t["unknownCostEvents"],
        "total_requests": t["totalRequests"],
        "daily_series": [
            {"date": d["date"], "requests": d["requests"], "cost": d["costUsd"]}
            for d in data["daily"]
        ],
        "model_breakdown": [
            {"model": m["modelId"], "calls": m["count"]} for m in data["topModels"]
        ],
    }
```

---

## Rate Limits on the Analytics Endpoint

`GET /v1/usage` counts against your key's normal per-minute rate limit; there
is no separate analytics quota and no response cache — every call scans the
window again, so poll it at most every few minutes.

::: tip Console Alternative
For a real-time dashboard without API integration, visit [fotohub.app/console/analytics](https://fotohub.app/console/analytics) — it includes live request graphs, model cost breakdowns, and wallet balance history.
:::
