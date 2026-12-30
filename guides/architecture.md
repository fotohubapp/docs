# Architecture Overview

What happens to a request between your code and the result.

## Request Lifecycle

```
Your app  ->  apis.fotohub.app  ->  authentication  ->  rate limit  ->  balance check
          ->  model (run by FOTOhub or by the model's provider)  ->  charge  ->  response
```

### 1. Authentication

Every request carries an API key (or a session token for account actions):

```
Authorization: Bearer fh_live_...
```

See [Authentication](/api/authentication).

### 2. Rate Limiting

Key, endpoint and tier limits apply; each answers `429` with `Retry-After`. See
[Rate Limits](/api/rate-limits).

### 3. Routing

| Prefix | What it does |
|--------|--------------|
| `/v1/ai/generate/*` | Image, video, music, 3D and speech generation |
| `/v1/ai/chat/*` | Chat |
| `/v1/ai/gabriel` | Model recommendation |
| `/v1/images/*`, `/v1/video/*`, `/v1/audio/*` | Processing tools |
| `/v1/billing/*`, `/v1/tiers/*` | Wallet and tiers |

You target a model by its public id. Which models are available is listed by
`GET /v1/models`.

### 4. Charging

The API is prepaid in USD. A request the wallet cannot cover is refused with `402` before any work
starts. Chat is charged from the tokens actually used. A generation that fails after it was charged
is refunded. See [Billing](/api/billing).

## Where processing runs

Do not assume your data stays in the EU. Image and video analysis tools and textured 3D run on
servers in the United States, and third-party models are processed by their providers.

## Async Operations

Video, some image and music models, and some 3D models answer `202` with a `job_id` and a
`poll_url`:

```
POST /v1/ai/generate/video            -> 202 { "job_id": "...", "status": "queued", "poll_url": "..." }
GET  /v1/ai/generate/video/{job_id}   -> { "status": "processing", "progress": 45 }
GET  /v1/ai/generate/video/{job_id}   -> { "status": "completed", "video_url": "..." }
```

[Webhooks](/guides/webhooks) can notify you instead of polling.
