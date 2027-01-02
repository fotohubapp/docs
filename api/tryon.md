# Virtual Try-On

The Try-On API dresses a photo of a person in a photo of a garment. You supply one person image and one garment image, say whether the garment is a top, a bottom or a one-piece, and the API returns a render of that person wearing that garment. It is a garment transfer, not a body simulation: it does not measure fit, predict size, or guarantee that fabric drapes the way the real product would. Used on model or product photography it produces catalog-grade results; used as a size advisor it will disappoint.

::: info Capabilities
- **One garment per call** — a top, a bottom, or a one-piece dress/suit
- **Outfits** — send a top *and* a bottom in one call and the API chains the passes
- **1-4 renders per request**, billed per output image
- **Flat-lay packshots or on-model references** both work, and you tell the API which one you sent
- **Reproducible output** via `seed`
- **Garment ids** — catalogue garments can be referenced by `garment_id`
- **Person photos are not kept** — an upload is purged within 24 h; only the render is stored permanently
:::

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/v1/ai/tryon` | API key | Submit a try-on job — returns `202` with a `job_id` |
| GET | `/v1/ai/tryon/{job_id}` | API key | Poll the job until it completes or fails |

**Base URL:** `https://apis.fotohub.app`
**Authentication:** `Authorization: Bearer YOUR_API_KEY`
**Model:** `virtual-try-on-001`
**Price:** $0.064309 per output image; $0.128617 for an outfit

---

## Timing

A render takes seconds, not milliseconds, so this is not a live camera effect. `estimated_seconds` in the responses is a hint for a progress bar, not a deadline: poll until the status is final and allow a generous timeout. For a storefront, pre-render your popular products and show a progress state for the rest.

## Why the API is asynchronous

Holding an HTTP connection open for a whole render is a bad deal for everyone: proxies and load balancers time it out, mobile networks drop it, and a retry after a timeout re-runs work you already paid for. So try-on is a job. You submit, get a `job_id` and a `poll_url` back immediately, and poll until the render is ready.

```
  POST /v1/ai/tryon
        │
        │  wallet charged here, before the job exists
        ▼
   ┌──────────┐
   │  queued  │
   └────┬─────┘
        │  worker picks it up
        ▼
   ┌────────────┐
   │ processing │  progress: 0 → 100
   └─────┬──────┘
         │
    ┌────┴─────┐
    ▼          ▼
┌───────────┐ ┌────────┐
│ completed │ │ failed │
│  images[] │ │ error  │
└───────────┘ └────────┘
```

Billing happens at submit time. If the job cannot be queued, or the render fails, the charge is returned to your wallet.

---

## POST /v1/ai/tryon

Submit a try-on job.

### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `person_image_url` | string | **Yes** | — | Publicly reachable URL of the person photo. Full-body or three-quarter framing, single person, garment area unobstructed. |
| `garment_image_url` | string | Conditional | — | Publicly reachable URL of the garment photo. Required unless you pass `garment_id`. |
| `garment_id` | uuid | Conditional | — | A garment from the catalogue. Used only when `garment_image_url` is absent. Supplies the garment image, and overrides `category` and `garment_photo_type`. |
| `category` | string | No | `"tops"` | `"tops"`, `"bottoms"` or `"one-pieces"`. Any other value is rejected with `400`. |
| `garment_photo_type` | string | No | `"flat-lay"` | How the garment reference was shot: `"flat-lay"`, `"model"` or `"auto"`. |
| `num_images` | integer | No | `1` | Renders to produce, 1–4. Values outside the range are clamped, not rejected. Charged per image. Forced to `1` for an outfit. |
| `seed` | integer | No | random | Fixed seed for reproducible output. Same inputs plus same seed give the same render. |
| `garments` | array | No | — | Two garments to apply in one job — a top and a bottom. See [Outfits](#outfits-a-top-and-a-bottom-in-one-call). When present with more than one entry, the single-garment fields above are ignored. |

Only `person_image_url` plus one of `garment_image_url` / `garment_id` are strictly required. Everything else has a working default — but `category` and `garment_photo_type` are the two fields that most affect output quality, so set them deliberately.

### Response — 202 Accepted

```json
{
  "model": "virtual-try-on-001",
  "job_id": "7c1e9f42-3a5b-4d8e-9f01-2b3c4d5e6f70",
  "status": "queued",
  "category": "tops",
  "cost_usd": 0.064309,
  "currency": "USD",
  "billing": { "method": "wallet", "cost_usd": 0.064309, "balance_usd": 49.87, "currency": "USD" },
  "estimated_seconds": 8,
  "poll_url": "https://apis.fotohub.app/v1/ai/tryon/7c1e9f42-3a5b-4d8e-9f01-2b3c4d5e6f70"
}
```

`category` is echoed back because a `garment_id` may have changed it. Use the returned value, not the one you sent.

### Response — 402 Payment Required

The wallet is charged before the job is created, so a short balance fails the submit and nothing is queued. Top up and resubmit.

---

## Outfits: a top and a bottom in one call

The underlying model transfers exactly one garment per pass. An outfit is therefore two passes: the top goes on first, and the render that comes out of that pass becomes the input to the bottom pass. Send `garments[]` with two entries and the API runs both for you, returning a single job.

```bash
curl -X POST https://apis.fotohub.app/v1/ai/tryon \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "person_image_url": "https://example.com/person.jpg",
    "garments": [
      { "garment_image_url": "https://example.com/tshirt.png", "category": "tops" },
      { "garment_image_url": "https://example.com/jeans.png", "category": "bottoms" }
    ]
  }'
```

Each entry takes the same fields as a single-garment call: `garment_image_url` **or** `garment_id`, plus optional `category` and `garment_photo_type`. Order in the array does not matter — the API always applies the top before the bottom, because that is the direction verified end to end.

### Rules

| Rule | Detail |
|------|--------|
| Exactly two garments | One `tops` and one `bottoms`. Anything else — two tops, three entries, a `one-pieces` in the array — is rejected with `400`. |
| One-pieces cannot combine | A dress or jumpsuit already covers the body. Send it as a normal single-garment call. |
| `num_images` is forced to `1` | Two chained passes with four renders each would multiply cost and latency for a result nobody asked for. |
| Cost is $0.128617 | The price of two passes, charged once. |
| `estimated_seconds` doubles | 16 instead of 8, because there are two passes. |

A single entry in `garments[]` is treated as an ordinary single-garment request and billed at the single-image price — the outfit price applies only when there are genuinely two.

### Response

Identical in shape to a single-garment submit, with the outfit's cost and estimate:

```json
{
  "model": "virtual-try-on-001",
  "job_id": "381e0971-c3e9-499c-b927-4bced6103160",
  "status": "queued",
  "category": "tops",
  "cost_usd": 0.128617,
  "currency": "USD",
  "billing": { "method": "wallet", "cost_usd": 0.128617, "balance_usd": 49.74, "currency": "USD" },
  "estimated_seconds": 16,
  "poll_url": "https://apis.fotohub.app/v1/ai/tryon/381e0971-c3e9-499c-b927-4bced6103160"
}
```

Poll it exactly like any other job. `progress` moves through both passes — roughly 30 after the first, 55 mid-chain, 100 on completion — and `images` contains **one** URL: the finished outfit. The intermediate render, the person wearing the new top but their own original trousers, is never returned and never lands in your library.

### If the second pass fails

The first pass is real work, so a failure in the second one does not throw it away. The job completes with the top-only render and half of the outfit price is refunded. The poll response does not flag this case, so look at the result before presenting it as the complete outfit.

::: warning No accessories
`tops`, `bottoms` and `one-pieces` are the only categories the model understands. Hats and shoes were tested and do **not** work: a cap passed as `tops` lands on the head but recolours the whole outfit, and sneakers passed as `bottoms` are ignored outright — and both return `200`, so only looking at the image reveals it. Do not build a footwear or headwear feature on this endpoint.
:::

---

## GET /v1/ai/tryon/{job_id}

Poll a job. Returns immediately with the current state — call it in a loop with a short delay. A 2-second interval is a sensible floor; polling faster only burns rate limit.

The job must belong to the account that submitted it. Anything else — a wrong ID, another account's job, or a job that is not a try-on — returns `404`.

### Status values

| Status | Meaning |
|--------|---------|
| `queued` | Accepted and charged, not started yet |
| `processing` | Running. `progress` climbs from 0 to 100 |
| `completed` | Done. `images` holds the render URLs |
| `failed` | Not done. `error` explains why. |

### Response — in progress

```json
{
  "job_id": "7c1e9f42-3a5b-4d8e-9f01-2b3c4d5e6f70",
  "status": "processing",
  "progress": 40,
  "estimated_seconds": 8
}
```

### Response — completed

```json
{
  "job_id": "7c1e9f42-3a5b-4d8e-9f01-2b3c4d5e6f70",
  "status": "completed",
  "progress": 100,
  "estimated_seconds": 8,
  "images": [
    "https://s1.fotohub.app/storage/v1/object/public/photos/1f2e3d4c-5b6a-7980-a1b2-c3d4e5f60718/ai-gen-1769512800123-9a8b7c.png"
  ],
  "metadata": {
    "model": "virtual-try-on-001"
  }
}
```

### Fewer images than ordered

With `num_images` of 2 or more, an image can be missing, for example because a safety filter blocked it. The job still completes with the images that are there, and the price of the missing ones comes back by itself, to where it was taken from: your wallet, your plan credits, or both. The answer says so:

```json
{
  "job_id": "7c1e9f42-3a5b-4d8e-9f01-2b3c4d5e6f70",
  "status": "completed",
  "progress": 100,
  "estimated_seconds": 8,
  "images": ["https://s1.fotohub.app/...", "https://s1.fotohub.app/...", "https://s1.fotohub.app/..."],
  "num_images_requested": 4,
  "num_images": 3,
  "refunded_usd": 0.064309
}
```

| Field | Type | Description |
|-------|------|-------------|
| `num_images_requested` | integer | How many images you ordered. Only when fewer came |
| `num_images` | integer | How many came. Only when fewer came |
| `refunded_usd` | number | What is back in your wallet for the missing ones |
| `refunded_credits` | number | What is back in your plan credits for the missing ones |
| `refund_pending` | boolean | `true` while a part of it is not back yet. Left out otherwise |

These fields are left out when every image came. When only `num_images_requested` and `num_images` are there, the amount could not be read at that moment: poll again.

An outfit is always one image, so its half refund is not shown here. See [If the second pass fails](#if-the-second-pass-fails).

### Response — failed

```json
{
  "job_id": "7c1e9f42-3a5b-4d8e-9f01-2b3c4d5e6f70",
  "status": "failed",
  "progress": 0,
  "estimated_seconds": 8,
  "error": "Try-on produced no image — the photo was likely blocked by a safety filter"
}
```

The most common failure is a safety filter rejecting the person photo. Retry with a different photo rather than the same one — the filter is deterministic enough that a repeat will fail the same way.

---

## The garment catalogue

A garment can be referenced instead of uploaded: pass `garment_id` with no `garment_image_url`. The stored garment then **overrides the `category` you sent, and supplies `garment_photo_type` if you did not send one**.

An unknown `garment_id` returns `404 Garment not found`. `garment_image_url` takes precedence: if you pass both, the URL is used. The public API has no route that lists garments, so API integrations normally send `garment_image_url`.

---

## Choosing the category and photo type

### Category

| Value | Use for | Notes |
|-------|---------|-------|
| `tops` | Shirts, t-shirts, blouses, jackets, coats, sweaters | The default, and the most reliable |
| `bottoms` | Trousers, jeans, skirts, shorts | Needs the waistline visible in the person photo |
| `one-pieces` | Dresses, jumpsuits, overalls, suits worn as one garment | Use this rather than `tops` for anything covering torso and legs |

A single garment field dresses one garment. To put on a top **and** a bottom, send both in `garments[]` and the API chains the passes for you — see [Outfits](#outfits-a-top-and-a-bottom-in-one-call). Chaining by hand still works, but there is no longer a reason to.

### Photo type

`garment_photo_type` tells the model how much of the garment it has to infer.

| Value | Send when | Effect |
|-------|-----------|--------|
| `flat-lay` | The garment is a packshot: laid flat, on a hanger, on a plain background, no person | The whole garment is visible, so nothing is inferred. Best fidelity. **Default.** |
| `model` | The garment is worn by someone in the reference photo | The garment is separated from the reference model first, so occluded parts (a tucked hem, an arm across the chest) are reconstructed |
| `auto` | You genuinely do not know, e.g. mixed supplier feeds | Left to the model to decide. Correct when it works, wrong sometimes — prefer an explicit value |

**Flat-lay references give better renders.** If you have both a packshot and a lifestyle shot of the same product, send the packshot.

### Input photo quality

- One person, facing the camera, garment area unobstructed by arms, bags or props
- Even lighting; heavy shadow across the garment area degrades the render
- Plain or uncluttered background on the garment reference
- JPEG or PNG; both images are fetched server-side, so no upload step is needed
- Publicly reachable URLs — a signed URL that expires before the worker fetches it will fail the job

---

## Pricing

| Item | USD |
|------|----:|
| One output image (`virtual-try-on-001`) | 0.064309 |
| A request with `num_images: 4` | 0.257236 |
| Outfit (top and bottom) | 0.128617 |

Charged from your wallet at submit. A job that fails is refunded, and so is every image that is missing from a completed job ([Fewer images than ordered](#fewer-images-than-ordered)). See [Billing](/api/billing).

---

## Complete worked example

Submit, poll to completion, download the render.

::: code-group

```python [Python]
import os
import time
import requests

BASE = "https://apis.fotohub.app/v1/ai"
HEADERS = {
    "Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}",
    "Content-Type": "application/json",
}
TERMINAL = {"completed", "failed"}


def try_on(person_url: str, garment_url: str, category: str = "tops") -> list[str]:
    submit = requests.post(f"{BASE}/tryon", headers=HEADERS, json={
        "person_image_url": person_url,
        "garment_image_url": garment_url,
        "category": category,
        "garment_photo_type": "flat-lay",
        "num_images": 1,
        "seed": 42,
    })
    if submit.status_code == 402:
        raise RuntimeError(f"wallet too low: {submit.json()['detail']}")
    submit.raise_for_status()

    job = submit.json()
    print(f"queued {job['job_id']}, ~{job['estimated_seconds']}s, {job['cost_usd']:.4f} USD")

    # Rendering takes a while, so poll rather than hold the connection open.
    deadline = time.time() + job["estimated_seconds"] * 4 + 30
    while time.time() < deadline:
        time.sleep(2)
        status = requests.get(f"{BASE}/tryon/{job['job_id']}", headers=HEADERS).json()
        print(f"  {status['status']} {status['progress']}%")
        if status["status"] in TERMINAL:
            break
    else:
        raise TimeoutError(f"job {job['job_id']} never finished")

    if status["status"] == "failed":
        raise RuntimeError(status["error"])
    return status["images"]


images = try_on(
    person_url="https://example.com/model-front.jpg",
    garment_url="https://example.com/linen-shirt-packshot.jpg",
    category="tops",
)

for i, url in enumerate(images):
    with open(f"tryon-{i}.png", "wb") as fh:
        fh.write(requests.get(url).content)
    print(f"saved tryon-{i}.png from {url}")
```

```typescript [TypeScript]
import { writeFile } from "node:fs/promises";

const BASE = "https://apis.fotohub.app/v1/ai";
const headers = {
  Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
  "Content-Type": "application/json",
};
const TERMINAL = ["completed", "failed"];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function tryOn(personUrl: string, garmentUrl: string, category = "tops") {
  const submit = await fetch(`${BASE}/tryon`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      person_image_url: personUrl,
      garment_image_url: garmentUrl,
      category,
      garment_photo_type: "flat-lay",
      num_images: 1,
      seed: 42,
    }),
  });

  const job = await submit.json();
  if (submit.status === 402) throw new Error(`wallet too low: ${JSON.stringify(job.detail)}`);
  if (!submit.ok) throw new Error(`submit failed: ${submit.status}`);

  console.log(`queued ${job.job_id}, ~${job.estimated_seconds}s, ${job.cost_usd} USD charged`);

  // Rendering takes a while, so poll rather than hold the connection open.
  const deadline = Date.now() + job.estimated_seconds * 4000 + 30_000;
  let status;
  while (Date.now() < deadline) {
    await sleep(2000);
    status = await fetch(`${BASE}/tryon/${job.job_id}`, { headers }).then((r) => r.json());
    console.log(`  ${status.status} ${status.progress}%`);
    if (TERMINAL.includes(status.status)) break;
  }

  if (!status || !TERMINAL.includes(status.status)) throw new Error("job never finished");
  if (status.status === "failed") throw new Error(status.error);
  return status.images as string[];
}

const images = await tryOn(
  "https://example.com/model-front.jpg",
  "https://example.com/linen-shirt-packshot.jpg",
  "tops",
);

for (const [i, url] of images.entries()) {
  const bytes = Buffer.from(await fetch(url).then((r) => r.arrayBuffer()));
  await writeFile(`tryon-${i}.png`, bytes);
  console.log(`saved tryon-${i}.png from ${url}`);
}
```

```go [Go]
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"
)

const base = "https://apis.fotohub.app/v1/ai"

type submitResp struct {
	JobID            string  `json:"job_id"`
	CostUSD          float64 `json:"cost_usd"`
	EstimatedSeconds int     `json:"estimated_seconds"`
	Detail           any     `json:"detail"`
}

type statusResp struct {
	Status   string   `json:"status"`
	Progress int      `json:"progress"`
	Images   []string `json:"images"`
	Error    string   `json:"error"`
}

func do(req *http.Request) (*http.Response, error) {
	req.Header.Set("Authorization", "Bearer "+os.Getenv("FOTOHUB_API_KEY"))
	req.Header.Set("Content-Type", "application/json")
	return http.DefaultClient.Do(req)
}

func tryOn(personURL, garmentURL, category string) ([]string, error) {
	body, _ := json.Marshal(map[string]interface{}{
		"person_image_url":   personURL,
		"garment_image_url":  garmentURL,
		"category":           category,
		"garment_photo_type": "flat-lay",
		"num_images":         1,
		"seed":               42,
	})

	req, _ := http.NewRequest("POST", base+"/tryon", bytes.NewBuffer(body))
	resp, err := do(req)
	if err != nil {
		return nil, err
	}
	var job submitResp
	json.NewDecoder(resp.Body).Decode(&job)
	resp.Body.Close()

	if resp.StatusCode == http.StatusPaymentRequired {
		return nil, fmt.Errorf("wallet too low: %v", job.Detail)
	}
	if resp.StatusCode != http.StatusAccepted {
		return nil, fmt.Errorf("submit failed: %d", resp.StatusCode)
	}
	fmt.Printf("queued %s, ~%ds, $%.4f\n", job.JobID, job.EstimatedSeconds, job.CostUSD)

	// Rendering takes a while, so poll rather than hold the connection open.
	deadline := time.Now().Add(time.Duration(job.EstimatedSeconds*4+30) * time.Second)
	for time.Now().Before(deadline) {
		time.Sleep(2 * time.Second)

		sreq, _ := http.NewRequest("GET", base+"/tryon/"+job.JobID, nil)
		sresp, err := do(sreq)
		if err != nil {
			continue // transient; keep polling
		}
		var st statusResp
		json.NewDecoder(sresp.Body).Decode(&st)
		sresp.Body.Close()

		fmt.Printf("  %s %d%%\n", st.Status, st.Progress)
		switch st.Status {
		case "completed":
			return st.Images, nil
		case "failed":
			return nil, fmt.Errorf("try-on failed: %s", st.Error)
		}
	}
	return nil, fmt.Errorf("job %s never finished", job.JobID)
}

func main() {
	images, err := tryOn(
		"https://example.com/model-front.jpg",
		"https://example.com/linen-shirt-packshot.jpg",
		"tops",
	)
	if err != nil {
		panic(err)
	}

	for i, url := range images {
		resp, err := http.Get(url)
		if err != nil {
			panic(err)
		}
		data, _ := io.ReadAll(resp.Body)
		resp.Body.Close()

		name := fmt.Sprintf("tryon-%d.png", i)
		os.WriteFile(name, data, 0o644)
		fmt.Printf("saved %s from %s\n", name, url)
	}
}
```

```bash [cURL]
AUTH="Authorization: Bearer YOUR_API_KEY"

# 1. submit — returns 202 with a job_id and a poll_url
JOB=$(curl -sX POST https://apis.fotohub.app/v1/ai/tryon \
  -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{
    "person_image_url": "https://example.com/model-front.jpg",
    "garment_image_url": "https://example.com/linen-shirt-packshot.jpg",
    "category": "tops",
    "garment_photo_type": "flat-lay",
    "num_images": 1,
    "seed": 42
  }' | jq -r '.job_id')

echo "queued $JOB"

# 2. poll every 2s until the job leaves the running states
for _ in $(seq 1 30); do
  sleep 2
  STATE=$(curl -s "https://apis.fotohub.app/v1/ai/tryon/$JOB" -H "$AUTH")
  echo "$STATE" | jq -r '"  \(.status) \(.progress)%"'
  case "$(echo "$STATE" | jq -r .status)" in
    completed|failed) break ;;
  esac
done

# 3. download the render (or print the error)
echo "$STATE" | jq -r '.error // empty'
echo "$STATE" | jq -r '.images[]? ' | while read -r url; do
  curl -s -o "tryon-$(basename "$url")" "$url"
  echo "saved tryon-$(basename "$url")"
done
```

:::

---

## Consent and privacy — requirements, not suggestions

Try-on v1 is built for **model photography and product photography**: images you own or have a licence to, of people who agreed to be photographed for commercial use. Using it on anything else is a breach of these terms.

**You must not upload:**

- Photos of anyone who has not consented to their image being used this way
- Photos of minors, under any circumstances
- Photos of identifiable third parties scraped from social media, dating profiles, messaging apps or public web pages
- Photos intended to place someone in clothing that is sexual, degrading, or would misrepresent them

**What we do with a person photo:**

- It is a job input, not a stored asset. It is read by the worker that produces the render, and is never written to your media library.
- If you uploaded it through FOTOhub, it is deleted automatically **within 24 hours** by a scheduled purge. The window exists so one person photo can be tried against several garments in a session; it is not an archive. If you passed your own `person_image_url`, the file is yours and we never touch it.
- The render is stored in your account's storage, like any other generation output. You control its lifetime.
- Person photos are not used to train models.

**What you must do if you expose this to end users:**

1. Ask for explicit, informed consent before their photo is uploaded, and record that you asked.
2. Tell them the photo leaves their device and is processed by a third-party AI service.
3. Give them a way to delete the resulting renders.
4. Do not retain the source photo yourself longer than the session needs it.

::: warning Renders are synthetic and must be labelled
A try-on image is a generated depiction, not a photograph of that person in that garment. In a storefront, label it as a visualisation. Presenting a render as a real product photo is misleading advertising in most jurisdictions, and it will not match what arrives in the box.
:::

---

## Errors

| Status | Applies to | Meaning | What to do |
|--------|-----------|---------|-----------|
| `400` | POST | `person_image_url` missing | Send a reachable person photo URL |
| `400` | POST | Neither `garment_image_url` nor `garment_id` supplied | Send one of them |
| `400` | POST | `category` is not `tops`, `bottoms` or `one-pieces` | Use a supported category |
| `401` | both | Missing, invalid or revoked API key | Check the `Authorization: Bearer fh_live_*` header |
| `402` | POST | The wallet cannot cover the charge | Top up, then resubmit |
| `403` | GET | Your plan does not include image generation | Upgrade the plan |
| `404` | POST | `garment_id` does not resolve to a garment | Verify the ID |
| `404` | GET | No such job for this account, or it is not a try-on job | Verify the `job_id` came from this key |
| `429` | both | Rate limit exceeded | Back off and honour `Retry-After` |
| `500` | POST | The job could not be queued | The charge is reversed automatically; retry |

A failure inside the render itself does not show up as an HTTP error on submit — the job is accepted, then reports `status: "failed"` with an `error` on the poll. Always inspect the poll response instead of assuming a `202` means success.

---

## Related

- [Image generation](/api/image-generation) — text-to-image and the full model catalogue
- [Image editing](/api/image-editing) — masked edits, inpainting and object removal on an existing photo
- [Background Removal Pro](/api/background-removal) — clean packshots to use as garment references
- [Commerce Bridge](/integrations/commerce-bridge) — bulk catalog runs across hundreds of products
- [Billing](/api/billing) — wallet and spending limits
- [Rate limits](/api/rate-limits) — per-plan request budgets
- [Error handling](/api/errors) — platform-wide error conventions
