# Rate Limits

Three limits apply to API calls. Whichever is lowest wins, and each answers `429` with a
`Retry-After` header. None of them costs money: a refused request is not charged.

| Limit | Counted per | Default |
|-------|-------------|---------|
| Key limit | API key, all endpoints together | 60 requests per minute, settable up to 600 (`rateLimitPerMinute` on the key) |
| Endpoint limit | credential and path | see [the table below](#per-endpoint-limits) |
| Tier limit | account, on a few routes | 30 to 5,000 requests per minute by tier |

## Tier Limits

A tier sets how fast you may call. It does not change prices and includes no allowance: every call
is paid from the prepaid wallet ([Billing](/api/billing)). The tier window applies to the job poll
routes for video and try-on, 3D generation, Gabriel and translation.

| Tier | Slug | Unlocks at | Requests / minute |
|------|------|-----------|------------------:|
| PAYG Basic | `payg-basic` | default | 30 |
| PAYG Standard | `payg-standard` | $25 wallet balance or $50 lifetime spend | 120 |
| PAYG Premium | `payg-premium` | $120 wallet balance or $500 lifetime spend | 500 |
| Enterprise | `sub-enterprise` | by application | 5,000 |

Paid API plans are retired: `POST /v1/tiers/subscribe` answers `410`. Accounts that already held
one keep its limit (`sub-developer` 60, `sub-startup` 300, `sub-business` 1,000).

Check your tier with `GET /v1/tiers/current`:

```bash
curl -s https://apis.fotohub.app/v1/tiers/current \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

## Per-endpoint limits

The window is 60 seconds.

| Endpoint | Requests / minute |
|----------|------------------:|
| `POST /v1/ai/generate/image` | 30 |
| `POST /v1/ai/chat/completions`, `/v1/ai/gabriel` | 30 |
| `POST /v1/ai/generate/music` | 10 |
| `POST /v1/ai/generate/video` | 60 |
| Job polls under `/v1/ai/generate/{video,image,music,sfx}/{job_id}` and `/v1/ai/tryon/{job_id}` | 60 |
| `POST /v1/ai/translate` | 60 |
| `POST /v1/embeddings`, `/v1/search/web` | 120 |
| `POST /v1/ai/document` | 10 |
| `/v1/images/remove-background`, `/blur-background`, `/add-shadow`, `/colorize`, `/face-restore`, `/depth-map` | 20 |
| `/v1/images/replace-background` | 15 |
| `/v1/images/batch` | 10 |
| `/v1/video/transcode`, `/speed`, `/effects`, `/watermark` | 15 |
| `/v1/video/merge`, `/stabilize`, `/subtitles` | 10 |
| `/v1/video/upscale`, `/ai-director`, `/lip-sync` | 5 |
| `/v1/shorts/*` (`/v1/shorts/agent`: 3) | 10 |
| `POST /v1/story/generate` | 3 |
| `/v1/audio/*` | 20 |
| `/v1/photos/upload` | 20 |
| `/v1/auth/keys` | 30 |
| `/v1/billing/topup`, `/v1/storage/s3/buy` | 3 |
| Everything else | 60 |

Changing tier does not lift an endpoint limit. A higher key limit does not either.

## Rate Limit Headers

Responses authenticated with an API key carry:

| Header | Meaning |
|--------|---------|
| `X-RateLimit-Limit` | Requests allowed per minute |
| `X-RateLimit-Remaining` | Requests left in the window |
| `X-RateLimit-Reset` | Unix time when the window resets |
| `X-Tier` | Your tier (on tier-limited routes) |

A `429` from the endpoint limit carries only `Retry-After`.

## 429 Too Many Requests

Read `Retry-After` from the headers. The body depends on which limit fired.

Endpoint limit:

```json
{ "error": "Rate limit exceeded. Please try again later." }
```

Key limit:

```json
{
  "detail": {
    "error": "rate_limit_exceeded",
    "message": "This API key is limited to 60 requests per minute. Raise the limit on the key in the console, or spread the calls out.",
    "limit_rpm": 60,
    "scope": "api_key"
  }
}
```

Tier limit:

```json
{
  "detail": {
    "error": "rate_limit_exceeded",
    "message": "Rate limit exceeded (120 requests/minute for payg-standard tier). Upgrade your tier for higher limits.",
    "tier": "payg-standard",
    "limit_rpm": 120,
    "upgrade_url": "https://fotohub.app/console/tiers"
  }
}
```

## Exponential Backoff with Jitter

Both SDKs retry `429` with backoff. For your own client:

::: code-group

```python [Python]
import os
import random
import time

import requests


def get(path: str, attempts: int = 5) -> requests.Response:
    for attempt in range(attempts):
        res = requests.get(
            f"https://apis.fotohub.app{path}",
            headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
            timeout=60,
        )
        if res.status_code != 429:
            return res
        wait = float(res.headers.get("Retry-After", 2 ** attempt))
        time.sleep(wait + random.random())
    return res


print(get("/v1/billing/balance").json())
```

```typescript [TypeScript]
async function get(path: string, attempts = 5): Promise<Response> {
  let res!: Response;
  for (let attempt = 0; attempt < attempts; attempt++) {
    res = await fetch(`https://apis.fotohub.app${path}`, {
      headers: { Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}` },
    });
    if (res.status !== 429) break;
    const wait = Number(res.headers.get("retry-after") ?? 2 ** attempt);
    await new Promise((r) => setTimeout(r, (wait + Math.random()) * 1000));
  }
  return res;
}

console.log(await (await get("/v1/billing/balance")).json());
```

:::

## Staying under the limit

- Watch `X-RateLimit-Remaining` and slow down before it reaches zero.
- Use [webhooks](/guides/webhooks) instead of polling where they apply.
- Poll video jobs every 10 seconds or so; with the default key limit, six jobs polled that way use most of it.
- Cache model lists and price tables.

## Related APIs

- [Error Handling](/api/errors)
- [Authentication](/api/authentication)
- [Billing](/api/billing)
