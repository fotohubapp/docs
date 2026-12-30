---
title: Batch Processing
---

# Batch Processing

Generate many images or videos without hitting rate limits or paying twice.

## Architecture Overview

1. Price the batch first with `POST /v1/billing/estimate`.
2. Run a few requests at a time. `POST /v1/ai/generate/image` allows 30 per minute, and a key 60 per
   minute by default ([Rate Limits](/api/rate-limits)).
3. Give every item its own `X-Idempotency-Key`, so a retry is not billed twice.
4. Save results as they arrive, and stop on `402`.

```python
from fotohub import FotoHub

client = FotoHub()  # reads FOTOHUB_API_KEY
estimate = client.estimate_cost(
    [{"type": "generate_image", "model": "seedream-5-0-260128", "count": 200}]
)
if not (estimate["sufficient"] and estimate["priced"]):
    raise SystemExit(f"Not starting: {estimate}")
```

## Concurrent Image Generation

::: code-group

```python [Python]
import asyncio

from fotohub import AsyncFotoHub, FotoHubError, InsufficientFundsError

PROMPTS = ["a red mug", "a blue mug", "a green mug"]


async def main():
    limit = asyncio.Semaphore(3)
    async with AsyncFotoHub() as client:

        async def one(prompt: str):
            async with limit:
                try:
                    result = await client.generate_image(prompt, model="seedream-5-0-260128")
                    return prompt, result["images"][0], None
                except InsufficientFundsError:
                    raise
                except FotoHubError as error:
                    return prompt, None, error

        for prompt, image, error in await asyncio.gather(*(one(p) for p in PROMPTS)):
            print(prompt, image if error is None else f"failed: {error}")


asyncio.run(main())
```

```typescript [TypeScript]
import { FotoHub, InsufficientCreditsError } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });
const prompts = ["a red mug", "a blue mug", "a green mug"];

async function run(concurrency: number) {
  let next = 0;
  async function worker() {
    while (next < prompts.length) {
      const prompt = prompts[next++];
      try {
        const result = await client.generateImage({ prompt, model: "seedream-5-0-260128" });
        console.log(prompt, result.images[0]);
      } catch (error) {
        if (error instanceof InsufficientCreditsError) throw error;
        console.error(prompt, error);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
}

await run(3);
```

:::

To process existing images instead, `POST /v1/images/batch` takes 1-50 `image_urls` and a list of
`operations` (`enhance`, `denoise`, `color-grade`, `resize`, `convert`) in one synchronous call.

## Rate-Aware Queue

Space the starts so that you stay below the limit, whatever the response times are.

```python
import asyncio
import time


class Pacer:
    def __init__(self, per_minute: int):
        self.interval = 60 / per_minute
        self.next_start = 0.0
        self.lock = asyncio.Lock()

    async def wait(self) -> None:
        async with self.lock:
            delay = self.next_start - time.monotonic()
            if delay > 0:
                await asyncio.sleep(delay)
            self.next_start = time.monotonic() + self.interval


pacer = Pacer(per_minute=25)  # await pacer.wait() before each call
```

## Batch Video Generation (Async Jobs)

Submit all jobs first and keep the job ids, then poll them. Polls count against your key limit, so
poll slowly when there are many jobs.

```python
import os
import time
import uuid

import requests

API = "https://apis.fotohub.app"
headers = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}
prompts = ["a paper boat on a pond", "a kite over a beach"]

jobs = {}
for prompt in prompts:
    res = requests.post(
        f"{API}/v1/ai/generate/video",
        headers={**headers, "X-Idempotency-Key": str(uuid.uuid4())},
        json={"model": "seedance-2-0-mini", "prompt": prompt, "duration": 5},
    )
    res.raise_for_status()
    jobs[res.json()["job_id"]] = prompt

while jobs:
    time.sleep(20)
    for job_id in list(jobs):
        job = requests.get(f"{API}/v1/ai/generate/video/{job_id}", headers=headers).json()
        if job.get("status") in ("completed", "failed"):
            print(jobs.pop(job_id), job["status"], job.get("video_url") or job.get("error"))
```

## Progress Tracking with Webhooks

Instead of polling, subscribe to `generation.completed` and `generation.failed` and match each event
to your stored job id. Verify the signature: see [Webhooks](/guides/webhooks).

## Retry Failed Items

Retry only what can succeed: `429`, `5xx` and network errors. Reuse the item's idempotency key.

```python
import time

import requests


def post_with_retry(url, headers, payload, key, attempts=4):
    for attempt in range(attempts):
        res = requests.post(url, json=payload, headers={**headers, "X-Idempotency-Key": key}, timeout=300)
        if res.status_code not in (429, 500, 502, 503, 504):
            return res
        time.sleep(float(res.headers.get("Retry-After", 2 ** attempt)))
    return res
```

## Saving Results

Write one line per finished item, so an interrupted batch can resume where it stopped.

```python
import json
from pathlib import Path

LOG = Path("results.jsonl")
done = set()
if LOG.exists():
    done = {json.loads(line)["item"] for line in LOG.read_text().splitlines()}


def record(item: str, url: str) -> None:
    with LOG.open("a") as fh:
        fh.write(json.dumps({"item": item, "url": url}) + "\n")
```

Download or copy the files you want to keep, or have them delivered to your own
[storage bucket](/guides/bucket-delivery).

## Performance Tips

- Use `num_images` where the model supports it instead of repeating the same prompt.
- Test the prompt on one item before running the batch.
- Stop the whole run on the first `401` or `402`.

## Related

- [Error Handling](/guides/error-handling)
- [Rate Limits](/api/rate-limits)
