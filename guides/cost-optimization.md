# Cost Optimization Guide

Maximize output quality while minimizing spend. This guide covers model selection strategies, billing mechanics, batch savings, and monitoring tools.

::: info Key Takeaway
The API is paid in USD from a prepaid wallet. Every request has a price you can look up before you send it,
so most savings come from choosing the model, the resolution and the clip length.
:::

---

## Billing Model Overview

| | |
|-|-|
| **Currency** | USD |
| **Model** | Prepaid wallet; a request the wallet cannot cover answers `402` and nothing runs |
| **Failed jobs** | Refunded to the wallet |

The unit depends on the category: per image, per second of video, per 1000 output tokens (Seedance), per
1M tokens (chat), per 1000 characters (speech). [`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing)
publishes the price and unit of every model; [Pricing](/guides/pricing) explains the tables.

---

## Model Selection Decision Tree

Prices below are USD. The live pricing endpoint is the figure that counts.

### Image Generation

| Need | Model | Price per image |
|------|-------|-----------------|
| Cheapest drafts | `gpt-image-2` at 1K | $0.006 |
| General purpose (default in examples) | `seedream-5-0-260128` | $0.0315 |
| Higher detail | `dola-seedream-5-0-pro-260628` | $0.045 at 1K, $0.09 larger |

### Video Generation

The price is per second or per token, so clip length multiplies it.

| Need | Model | Price |
|------|-------|-------|
| Drafts | `seedance-2-0-mini` | about $0.38 for 5 s at 720p |
| Fixed per-second price | `veo-3.1-fast` | $0.096363/s at 720p |
| Longest clips | `seedance-2-5`, `kling-4.5-preview` | see [Pricing](/guides/pricing) |

### Chat / Text AI

Use `gpt-6-luna` ($0.10 / $0.50 per 1M tokens in/out) or `gpt-5.6-luna` ($0.20 / $1.20) for classification,
extraction and bulk summaries, and `gpt-5.6-terra` ($2 / $12) when the task needs it.

---

## Gabriel Model Selection

Gabriel is FOTOhub's model router. It does **not** run the generation for you —
`POST /v1/ai/gabriel` classifies your intent and returns a routing *decision*
(which endpoint and model to use). You then call that endpoint yourself. Ask
Gabriel first when you don't know which model fits a task; skip it when
you already do, since the extra round trip buys nothing.

::: danger Do not price anything from `credits_estimated`
The response still carries a `credits_estimated` field. **Ignore it.** It is a
leftover from consumer-web credit pricing, its numbers are stale, and the API does
not bill in credits at all. Price the model Gabriel picked with
`GET /v1/pricing?model=<id>` and nothing else. The field survives only because
published SDKs type it as non-optional; it will be removed after a deprecation
window.
:::

::: code-group
```python [Python]
import os

import requests
from fotohub import FotoHub

client = FotoHub()

decision = client.gabriel_classify(
    "Summarize this article in 3 bullet points: ...",
    language="en",
)

print(decision["action"])            # "route" | "answer" | "workflow" | "error"
print(decision.get("target"))        # e.g. "/generate/new"
print(decision.get("model_selected"))

# Then price what it chose — do NOT read credits_estimated.
price = requests.get(
    "https://apis.fotohub.app/v1/pricing",
    params={"model": decision["model_selected"]},
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    timeout=30,
).json()
print(price["legs"]["output"])       # {"unit": ..., "price_usd": ...}
```
```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const decision = await client.gabrielClassify({
  prompt: "Summarize this article in 3 bullet points: ...",
  language: "en",
});

console.log(decision.action, decision.target);
console.log(decision.model_selected);

// Then price what it chose — do NOT read credits_estimated.
const res = await fetch(
  `https://apis.fotohub.app/v1/pricing?model=${decision.model_selected}`,
  { headers: { Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}` } },
);
const price = await res.json();
console.log(price.legs.output); // { unit, price_usd }
```
```go [Go]
package main

import (
    "bytes"
    "encoding/json"
    "fmt"
    "net/http"
    "os"
)

func main() {
    payload := map[string]interface{}{
        "prompt":   "Summarize this article in 3 bullet points: ...",
        "language": "en",
    }
    body, _ := json.Marshal(payload)

    req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/gabriel", bytes.NewBuffer(body))
    req.Header.Set("Authorization", "Bearer "+os.Getenv("FOTOHUB_API_KEY"))
    req.Header.Set("Content-Type", "application/json")

    resp, _ := http.DefaultClient.Do(req)
    defer resp.Body.Close()

    var result map[string]interface{}
    json.NewDecoder(resp.Body).Decode(&result)
    // Price the chosen model with GET /v1/pricing?model=... — the
    // credits_estimated field in this response is stale and must not be used.
    fmt.Printf("action=%v model=%v\n",
        result["action"], result["model_selected"])
}
```
```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/ai/gabriel \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Summarize this article in 3 bullet points: ...",
    "language": "en"
  }'
```
:::

The request body is `prompt`, `language`, `context` and `enhance_prompt`. There is no routing mode
parameter. Related: `POST /v1/ai/gabriel/stream` (same decision as SSE).


::: tip
A classification call is not charged at the moment, but it counts against your rate limit.
:::


---

## Batch Processing Savings

Sending requests in parallel saves time, not money: each item is charged at the normal price.

### Concurrent Generation

::: code-group
```python [Python]
import asyncio
from fotohub import AsyncFotoHub

# Concurrency needs the async client. There is no async_generate_image() method
# on the sync FotoHub class -- AsyncFotoHub.generate_image() is awaitable.
async def batch_generate(prompts: list[str]):
    """Generate images concurrently — the calls overlap instead of queueing."""
    async with AsyncFotoHub() as client:
        tasks = [
            client.generate_image(prompt=p, model="seedream-5-0-260128")
            for p in prompts
        ]
        # return_exceptions keeps one content-policy rejection from
        # discarding the images that did succeed (and were billed).
        return await asyncio.gather(*tasks, return_exceptions=True)

prompts = [
    "Product photo: wireless headphones, white background",
    "Product photo: smart watch, white background",
    "Product photo: phone case, white background",
]

results = asyncio.run(batch_generate(prompts))
```
```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const prompts = [
  "Product photo: wireless headphones, white background",
  "Product photo: smart watch, white background",
  "Product photo: phone case, white background",
];

// Generate all concurrently
const results = await Promise.allSettled(
  prompts.map((prompt) =>
    client.generateImage({ prompt, model: "seedream-5-0-260128" })
  )
);

const successful = results.filter((r) => r.status === "fulfilled");
console.log(`${successful.length}/${prompts.length} succeeded`);
```
```go [Go]
package main

import (
    "bytes"
    "encoding/json"
    "fmt"
    "net/http"
    "os"
    "sync"
)

func generateImage(prompt string, wg *sync.WaitGroup, results chan<- string) {
    defer wg.Done()
    payload, _ := json.Marshal(map[string]string{
        "prompt": prompt,
        "model":  "seedream-5-0-260128",
    })
    req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/generate/image", bytes.NewBuffer(payload))
    req.Header.Set("Authorization", "Bearer "+os.Getenv("FOTOHUB_API_KEY"))
    req.Header.Set("Content-Type", "application/json")
    resp, _ := http.DefaultClient.Do(req)
    defer resp.Body.Close()
    var result map[string]interface{}
    json.NewDecoder(resp.Body).Decode(&result)
    results <- fmt.Sprintf("%v", result)
}

func main() {
    prompts := []string{
        "Product photo: wireless headphones, white background",
        "Product photo: smart watch, white background",
        "Product photo: phone case, white background",
    }

    var wg sync.WaitGroup
    results := make(chan string, len(prompts))

    for _, p := range prompts {
        wg.Add(1)
        go generateImage(p, &wg, results)
    }
    wg.Wait()
    close(results)

    for r := range results {
        fmt.Println(r)
    }
}
```
```bash [cURL]
# Parallel generation with xargs (4 concurrent)
echo "wireless headphones
smart watch
phone case" | xargs -P 4 -I {} curl -s -X POST \
  https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Product photo: {}, white background", "model": "seedream-5-0-260128"}'
```
:::

### Volume Savings

Larger wallet top-ups add a bonus in dollars. See
[Top-up packages and the volume bonus](/guides/pricing#top-up-packages-and-the-volume-bonus).

---

## Top-Up Packages

`GET /v1/billing/topup/packages` lists the current packages and bonus tiers.

---

## Monitoring Spending

### Real-Time Usage Dashboard

Check wallet balance and spend in the [console](https://fotohub.app/console/wallet):

- Balance, top-up history and the ledger entry behind every charge
- Spend by day and by model, in USD
- Any monthly spend cap you have set, and how much of it is used

### Programmatic Usage Check

::: warning `GET /v1/usage`, no SDK helper, no `period` parameter
The endpoint is `GET /v1/usage`.
Neither SDK wraps it: there is no `get_usage()` in Python nor `getUsage()` in
TypeScript, so call it over plain HTTP.

It always returns a fixed **last-30-days** window; `period` is not read. The
response is `{subscription, keys, totals, daily, topEndpoints, topModels,
latestEvents}`; `totals.currency` is a list of `{currency, amount}` pairs.
:::

::: code-group
```python [Python]
import os

import requests

usage = requests.get(
    "https://apis.fotohub.app/v1/usage",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    timeout=30,
).json()

print(f"Requests (30d): {usage['totals']['totalRequests']}")
print(f"Tokens (30d): {usage['totals']['totalTokens']}")
for row in usage["totals"]["currency"]:
    print(f"Spent: {row['amount']} {row['currency']}")
if usage["topModels"]:
    top = usage["topModels"][0]
    print(f"Top model: {top['modelId']} ({top['count']} calls)")
```
```typescript [TypeScript]
const res = await fetch("https://apis.fotohub.app/v1/usage", {
  headers: { Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}` },
});
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const usage = await res.json();

console.log(`Requests (30d): ${usage.totals.totalRequests}`);
for (const row of usage.totals.currency) {
  console.log(`Spent: ${row.amount} ${row.currency}`);
}
```
```go [Go]
package main

import (
    "encoding/json"
    "fmt"
    "net/http"
    "os"
)

func main() {
    req, _ := http.NewRequest("GET", "https://apis.fotohub.app/v1/usage", nil)
    req.Header.Set("Authorization", "Bearer "+os.Getenv("FOTOHUB_API_KEY"))
    resp, _ := http.DefaultClient.Do(req)
    defer resp.Body.Close()

    var usage map[string]interface{}
    json.NewDecoder(resp.Body).Decode(&usage)
    totals := usage["totals"].(map[string]interface{})
    fmt.Printf("Requests: %v\n", totals["totalRequests"])
    fmt.Printf("Spend by currency: %v\n", totals["currency"])
}
```
```bash [cURL]
curl -s https://apis.fotohub.app/v1/usage \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" | jq .
```
:::

### Budget Alerts via Webhooks

The wallet balance is already a hard ceiling, but you can set a lower monthly one —
useful for a shared key or an experiment you do not want draining a funded account:

```python
# Cap spend for the calendar month (USD). Requests past it return HTTP 402
# with code "spend_limit_reached" — distinct from insufficient_funds, because
# topping up will not clear it.
client.set_overage_limit(25)  # $25 per calendar month

client.set_overage_limit(0)   # 0 or None disables the cap
```

Subscribe to these to hear about money moving:

| Event | Fires when |
|-------|-----------|
| `billing.charged` | A charge settled. Carries the USD amount. |
| `billing.refunded` | A charge was reversed. |
| `billing.insufficient_funds` | A request was refused. Carries `required_usd` and `balance_usd`, so this is your low-balance alarm. |
| `generation.refunded` | A failed job's charge went back to the wallet. Reconciles against the `billing.charged` that preceded it. |

Take `billing.charged` **and** its reversals, not just the first: a ledger built on
debits alone over-counts spend on every failed job. `credits.low` and
`credits.depleted` are not subscribable on account webhooks — use
`billing.insufficient_funds` as the low-balance alarm.

See the [Webhooks Guide](/guides/webhooks) for full integration details.

---

## Cost Optimization Strategies

### 1. Pick the model per task

Draft on a cheap model and render the final once on a better one. Use
`POST /v1/billing/estimate` to price a batch before you run it.

### 2. Reuse results instead of regenerating

Store what you generated and serve the stored copy. Image URLs stay valid; video and audio URLs can be signed
and expire, so download the file.

### 3. Send the resolution you want

Several models price by resolution (`flux-2-pro`, `gpt-image-2`, the producer models). Set `image_size` or
`resolution` explicitly and check the tier you will get in [Image Generation](/api/image-generation).

### 4. Cap the spend

```python
from fotohub import FotoHub

client = FotoHub()
client.set_overage_limit(25)  # at most $25 per calendar month
client.set_overage_limit(0)   # remove the cap
```

### 5. Monitor and adjust

`GET /v1/usage` ranks `topModels` by call count, not by spend: multiply by the price before deciding what to
change.

---

## Cost Comparison Table

| Task | Lower-cost option | Higher-end option |
|------|-------------------|-------------------|
| Product photo | `seedream-5-0-260128` $0.0315 | `flux-2-pro` 4K $0.255 |
| Video at 720p, per second | `veo-3.1-fast` $0.096363 | `veo-3.1` $0.240165 |
| Chat, 1M input tokens | `gpt-5.6-luna` $0.20 | `gpt-5.6-terra` $2.00 |

---

## Related

- [Pricing Details](/guides/pricing)
- [Token Billing Explained](/guides/token-billing)
- [Batch Processing Guide](/guides/batch-processing)
- [Gabriel Chat Guide](/api/chat-llm)
- [Webhooks for Budget Alerts](/guides/webhooks)
