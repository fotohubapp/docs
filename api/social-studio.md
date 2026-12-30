---
title: Social Studio API Reference
description: Schedule posts to your connected social accounts and read analytics with a FOTOhub API key.
---

# Social Studio API

Schedule posts to the social accounts you connected in FOTOhub Social Studio, and read their analytics, with an API key.

**Base URL:** `https://apis.fotohub.app/v1/social` · **Auth:** `Authorization: Bearer YOUR_API_KEY`

::: warning Two different prefixes
`/v1/social/*` accepts API keys and is the API described here. `/social/v1/*` is the backend of the web app: it accepts only the session token of a signed-in user, and an API key gets `401`.
:::

Connecting an account (OAuth), publishing immediately, approval reviews, the inbox, automations, A/B tests and the AI caption tools are available in the web app, not to API keys. Calls on this page are free.

## Endpoints

| Method | Path | What it does |
|--------|------|--------------|
| `GET` | `/v1/social/accounts` | Your connected accounts |
| `POST` | `/v1/social/posts` | Schedule a post |
| `GET` | `/v1/social/posts` | List posts by status |
| `POST` | `/v1/social/posts/{post_id}/cancel` | Unschedule a post |
| `GET` | `/v1/social/analytics` | Totals, per-account figures and top posts |

The two `POST` routes need a key with write access. Scheduling and cancelling are limited to 30 requests a minute.

## List accounts

```bash
curl https://apis.fotohub.app/v1/social/accounts \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

The answer is `{"data": [...], "total": n}`. Each account carries `id`, `platform`, `account_name`, `status`, `reconnect_required` and related profile fields. Only accounts with `status: "active"` can receive posts.

## Schedule a post {#schedule-a-post}

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `text` | string | Yes | 1 to 25,000 characters |
| `account_ids` | string[] | Yes | 1 to 20 ids from `GET /v1/social/accounts` |
| `scheduled_at` | string | Yes | ISO 8601, at least one minute ahead. Without an offset it is UTC |
| `media_urls` | string[] | No | Up to 10 public image or video URLs |
| `link_url` | string | No | |
| `first_comment` | string | No | Up to 2,200 characters |
| `hashtags` | string[] | No | Up to 30 |
| `title` | string | No | Up to 300 characters |
| `dry_run` | boolean | No | Validate and preview only; nothing is created |

```python
import os
from datetime import datetime, timedelta, timezone
import requests

API = "https://apis.fotohub.app/v1/social"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

accounts = requests.get(f"{API}/accounts", headers=HEADERS).json()["data"]
post = {
    "text": "Our new collection is here.",
    "account_ids": [a["id"] for a in accounts if a["status"] == "active"][:1],
    "scheduled_at": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
    "media_urls": ["https://example.com/photo.jpg"],
    "dry_run": True,  # set to False to really schedule
}
res = requests.post(f"{API}/posts", headers=HEADERS, json=post)
res.raise_for_status()
print(res.json()["preview"])
```

A dry run answers `{"dry_run": true, "created": false, "preview": {...}}`. A real call answers `{"dry_run": false, "created": true, "post": {...}, "preview": {...}}`. If an account has an approval workflow the post is `pending_approval` and is published only after a reviewer approves it.

::: warning
A scheduled post is published to the third-party account at `scheduled_at` without further confirmation. Use `dry_run` while you build.
:::

## List posts

`GET /v1/social/posts?status=scheduled&limit=50&offset=0`

`status` is one of `scheduled` (default), `pending_approval`, `draft`, `publishing`, `published`, `partially_published`, `failed`. `limit` is 1 to 100.

## Cancel a scheduled post

```bash
curl -X POST https://apis.fotohub.app/v1/social/posts/POST_ID/cancel \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

The post becomes a draft; nothing is deleted. A post that is not scheduled answers `409 not_scheduled`.

## Analytics

`GET /v1/social/analytics?days=30&account_ids=ID1,ID2`

`days` is 1 to 90 (default 30). The answer is `{"days", "overview", "top_posts"}`. Figures are collected periodically, so a fresh post may not appear yet.

## Errors

| HTTP | `detail.error` | Meaning |
|------|----------------|---------|
| `401` | | Missing or invalid key |
| `404` | `account_not_found`, `not_found` | Not one of your accounts or posts |
| `409` | `account_needs_reconnect`, `not_scheduled` | Reconnect the account in the web app, or the post cannot be cancelled |
| `422` | `scheduled_in_the_past`, `invalid_scheduled_at`, `invalid_status` | Invalid request |
| `424` | `upstream_timeout`, `upstream_unavailable` | Social service temporarily unavailable; retry later |
| `429` | | Rate limit |

AI assistants can use the same functions through the [MCP server](/integrations/mcp).
