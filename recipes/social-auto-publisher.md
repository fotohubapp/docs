# Automated Social Studio & Multi-Platform Publisher

Schedule a content calendar to your connected social accounts from a script: write the captions with FOTOhub AI, preview them with a dry run, schedule them, then read the analytics.

Connect your accounts in FOTOhub Social Studio in the web app first. The API endpoints are described in the [Social Studio reference](/api/social-studio).

## 1. Architectural Workflow

```mermaid
flowchart TD
    A[Your media URLs and briefs] --> B[Captions: POST /v1/ai/chat/completions]
    B --> C[Preview: POST /v1/social/posts with dry_run]
    C --> D[Schedule: POST /v1/social/posts]
    D --> E[Follow: GET /v1/social/posts]
    E --> F[Measure: GET /v1/social/analytics]
```

## 2. The script

Scheduling and analytics are free; the caption call is billed per token. Install with `pip install fotohub requests`.

```python
import os
from datetime import datetime, timedelta, timezone

import requests
from fotohub import FotoHub

KEY = os.environ["FOTOHUB_API_KEY"]
API = "https://apis.fotohub.app/v1/social"
HEADERS = {"Authorization": f"Bearer {KEY}"}
DRY_RUN = True  # set to False to really publish

client = FotoHub(api_key=KEY)

CALENDAR = [
    {"brief": "Launch of our linen summer collection", "media": "https://example.com/linen.jpg"},
    {"brief": "Behind the scenes at our studio", "media": "https://example.com/studio.jpg"},
]

def caption(brief: str, platform: str) -> str:
    reply = client.chat(
        [
            {"role": "system", "content": f"Write one {platform} caption with up to 5 hashtags. Answer with the caption only."},
            {"role": "user", "content": brief},
        ],
        model="gpt-5.6-terra",
    )
    return reply["choices"][0]["message"]["content"].strip()

res = requests.get(f"{API}/accounts", headers=HEADERS)
res.raise_for_status()
accounts = [a for a in res.json()["data"] if a["status"] == "active"]

start = datetime.now(timezone.utc) + timedelta(days=1)
for day, item in enumerate(CALENDAR):
    for account in accounts:
        res = requests.post(f"{API}/posts", headers=HEADERS, json={
            "text": caption(item["brief"], account["platform"]),
            "account_ids": [account["id"]],
            "scheduled_at": (start + timedelta(days=day)).isoformat(),
            "media_urls": [item["media"]],
            "dry_run": DRY_RUN,
        })
        if not res.ok:
            print(account["platform"], res.status_code, res.json().get("detail"))
            continue
        print(res.json()["preview"])
```

One post per account lets each platform have its own caption. Scheduling is limited to 30 requests a minute, so pause between large batches.

Each platform has its own limits on length, media size and video duration. Check the dry run and the post status; a post that could not be published has status `failed` and a `last_error`.

## 3. Check what happened

```python
import os
import requests

API = "https://apis.fotohub.app/v1/social"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

for status in ("published", "failed"):
    posts = requests.get(f"{API}/posts", headers=HEADERS, params={"status": status}).json()["data"]
    for post in posts:
        print(status, post["id"], post.get("last_error", ""))

report = requests.get(f"{API}/analytics", headers=HEADERS, params={"days": 30}).json()
print(report["overview"])
```

## What the API does not do

Connecting accounts, publishing immediately, bulk import, A/B tests, optimal-time suggestions and social webhooks are not available to API keys. Use the web app for them.
