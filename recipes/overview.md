# Multimodal Automation Recipes & Production Blueprints

Recipes that combine several FOTOhub API calls into one pipeline. Paid calls are billed to your account: see [Billing](/api/billing) and [`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing).

---

## Executive Recipe Matrix

| # | Recipe | What it does |
|:--|:---|:---|
| 01 | [Video to Viral Shorts](./video-to-shorts.md) | Long video to vertical clips with captions |
| 02 | [Podcast to Viral Clips](./podcast-to-clips.md) | Podcast episodes to vertical clips |
| 03 | [Automated UGC Video Ads](./ugc-video-campaigns.md) | Product page to short video ads |
| 04 | [Video Sound Design & Foley](./video-sound-design.md) | Sound effects and music for a video |
| 05 | [Multilingual Lip-Sync Dubbing](./lip-sync-dubbing.md) | Revoice a video and match the lips |
| 06 | [Virtual Try-On Fashion Studio](./virtual-tryon-fashion.md) | Put a garment on a model photo |
| 07 | [Brand DNA & Virtual Influencers](./brand-dna-virtual-influencers.md) | A consistent brand face across images |
| 08 | [Automated Social Publisher](./social-auto-publisher.md) | Write captions and schedule posts |
| 09 | [2D Photo to AR 3D Assets](./image-to-3d.md) | One photo to a GLB or USDZ model |
| 10 | [E-Commerce Catalog Automation](./ecommerce-catalog-automation.md) | Product photos and copy for a catalogue |
| 11 | [Document & Invoice Intelligence](./document-intelligence-pipeline.md) | Invoice images to JSON |

---

## Multi-Engine Orchestration Blueprint

The power of FOTOhub recipes lies in chaining specialized engines together. Below is a complete, production-ready script orchestrating a multi-stage workflow:
1. Generate an e-commerce product image on **Seedream 5.0**.
2. Isolate the subject with background removal.
3. Reconstruct a textured 3D mesh via **FH Pro 3D**, requesting the export format you need directly (GLB for web/WebGL, USDZ for Apple AR Quick Look).

::: tip
There is no separate mesh-optimization or format-conversion endpoint — `/v1/ai/generate/3d`
exports the format you ask for (`glb`, `obj`, `stl`, or `usdz`) in the same job. If you need
both a GLB and a USDZ of the same model, submit two jobs with the same input and a different
`format`.
:::

::: code-group

```python [Python Orchestrator]
"""
Production Multi-Engine Pipeline Orchestrator:
2D Image Generation -> Background Removal -> Textured 3D Reconstruction (GLB + USDZ)
"""

import base64
import os
import requests

API_KEY = os.environ["FOTOHUB_API_KEY"]
BASE_URL = "https://apis.fotohub.app"
HEADERS = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

def generate_3d(image_base64: str, fmt: str) -> str:
    """Generate one FH Pro 3D mesh and return the delivered URL for `fmt`.

    `POST /v1/ai/generate/3d` is synchronous — it holds the connection open
    (up to ~3 minutes) and returns the finished model in the same response,
    under `url`. There is no job/poll pattern for this endpoint.
    """
    res = requests.post(f"{BASE_URL}/v1/ai/generate/3d", headers=HEADERS, json={
        "mode": "image-to-3d",
        "model": "fh-pro-3d",
        "image_base64": image_base64,
        "format": fmt,
        "quality": "high",
    }, timeout=200)
    res.raise_for_status()
    return res.json()["url"]

def run_multimodal_pipeline(prompt: str):
    print("=== Step 1: Generating Product Studio Image ===")
    img_res = requests.post(f"{BASE_URL}/v1/ai/generate/image", headers=HEADERS, json={
        "prompt": prompt,
        "model": "seedream-5-0-260128",
        "aspect_ratio": "1:1"
    })
    img_res.raise_for_status()
    image_url = img_res.json()["images"][0]
    print(f"[✓] Image Generated: {image_url} (Charged: ${img_res.json().get('usd_charged', 0):.4f} USD)")

    print("\n=== Step 2: Isolating Subject via Background Removal ===")
    bg_res = requests.post(f"{BASE_URL}/v1/images/remove-background", headers=HEADERS, json={
        "image_url": image_url
    })
    bg_res.raise_for_status()
    cutout_url = bg_res.json()["output_url"]
    print(f"[✓] Clean Alpha Cutout: {cutout_url}")

    cutout_bytes = requests.get(cutout_url).content
    cutout_b64 = base64.b64encode(cutout_bytes).decode()

    print("\n=== Step 3: Textured 3D Reconstruction (self-hosted FH Pro 3D) ===")
    glb_url = generate_3d(cutout_b64, "glb")
    print(f"[✓] Interactive WebGL asset (GLB): {glb_url}")

    usdz_url = generate_3d(cutout_b64, "usdz")
    print(f"[✓] Apple AR Quick Look asset (USDZ): {usdz_url}")

    print("\n================ PIPELINE COMPLETE ================")
    print(f"Product: {prompt}")
    print(f"Interactive WebGL (GLB): {glb_url}")
    print(f"Apple Augmented Reality (USDZ): {usdz_url}")

if __name__ == "__main__":
    run_multimodal_pipeline(
        prompt="Modern minimalist ceramic coffee kettle with matte terracotta finish on white background"
    )
```

```typescript [TypeScript Orchestrator]
import axios from "axios";

const API_KEY = process.env.FOTOHUB_API_KEY!;
const BASE_URL = "https://apis.fotohub.app";
const headers = {
  Authorization: `Bearer ${API_KEY}`,
  "Content-Type": "application/json"
};

async function runECommercePipeline() {
  console.log("Step 1: Generating studio image...");
  const imgRes = await axios.post(`${BASE_URL}/v1/ai/generate/image`, {
    prompt: "Luxury chronograph titanium wristwatch on dark marble",
    model: "seedream-5-0-260128",
    aspect_ratio: "1:1"
  }, { headers });

  const imageUrl = imgRes.data.images[0];
  console.log(`[✓] Generated Image: ${imageUrl}`);

  console.log("Step 2: Removing background...");
  const bgRes = await axios.post(`${BASE_URL}/v1/images/remove-background`, {
    image_url: imageUrl
  }, { headers });
  const cutoutUrl = bgRes.data.output_url;

  console.log("Step 3: Generating textured 3D model (self-hosted FH Pro 3D)...");
  const cutoutBytes = await axios.get(cutoutUrl, { responseType: "arraybuffer" });
  const cutoutB64 = Buffer.from(cutoutBytes.data).toString("base64");

  // POST /v1/ai/generate/3d is synchronous — it returns the finished model
  // in this same response (under `url`), not a job_id to poll.
  const modelRes = await axios.post(`${BASE_URL}/v1/ai/generate/3d`, {
    mode: "image-to-3d",
    model: "fh-pro-3d",
    image_base64: cutoutB64,
    format: "glb",
    quality: "high"
  }, { headers, timeout: 200_000 });

  console.log(`[✓] Production GLB Model Ready: ${modelRes.data.url}`);
}

runECommercePipeline().catch(console.error);
```

```go [Go Orchestrator]
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"time"
)

func main() {
	apiKey := os.Getenv("FOTOHUB_API_KEY")
	client := &http.Client{Timeout: 30 * time.Second}

	// Synthesize voice for marketing ad
	ttsPayload := map[string]interface{}{
		"text":     "Experience unparalleled precision with the all-new Titanium Chronograph.",
		"model":    "grok",
	}
	body, _ := json.Marshal(ttsPayload)

	// Gemini TTS (/v1/ai/tts/gemini/synthesize) is currently switched off (410); grok speech is the live route.
	req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/generate/speech", bytes.NewBuffer(body))
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()

	var result map[string]interface{}
	json.NewDecoder(resp.Body).Decode(&result)
	fmt.Printf("[✓] Voice-over synthesized: %s (USD Charged: $%.4f)\n", 
		result["audio_url"], result["usd_charged"])
}
```

```bash [cURL Orchestrator]
# 1. Generate Product Concept
IMAGE_URL=$(curl -s -X POST https://apis.fotohub.app/v1/ai/generate/image \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Matte black ceramic coffee cup on travertine table",
    "model": "seedream-5-0-260128",
    "aspect_ratio": "1:1"
  }' | jq -r '.images[0]')

echo "[✓] Master Image: $IMAGE_URL"

# 2. Extract Alpha Cutout
CUTOUT_URL=$(curl -s -X POST https://apis.fotohub.app/v1/images/remove-background \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"image_url\": \"$IMAGE_URL\"}" | jq -r '.output_url')

echo "[✓] Alpha Mask: $CUTOUT_URL"
```

:::

---

## Enterprise Production Planning

FOTOhub does not publish per-cluster cold-start times, concurrency ceilings, or a
p95 SLA figure for each engine — no such numbers are measured or contracted, so
this page will not quote any. What you can rely on instead:

- **Per-endpoint rate caps.** Expensive endpoints (video, 3D, lip-sync, story) carry
  their own request-per-minute ceiling regardless of your tier — see
  [Rate Limits](/api/rate-limits) for the exact table.
- **Refund on engine failure.** If a paid generation fails on the provider/engine
  side, the charge is reversed and the error response says so explicitly
  (`"No charge was made for this request."`).
- **Async status, not guessed timing.** Async endpoints (video, IDA Q image,
  clipping jobs) return a `job_id` you poll for real status — do not hardcode an
  expected completion time; poll until `status` is `completed` or `failed`.

If your enterprise workload needs a contracted concurrency or latency guarantee,
talk to your account team — this is negotiated per contract, not a platform-wide
published number.

---

## Production Resilience & Failure Recovery

### Exponential Backoff with Jitter
Network hiccups and transient HTTP 503/429 errors must never crash long-running batch jobs. Implement full jitter exponential backoff:

$$t_{\text{sleep}} = \min(t_{\text{max}}, t_{\text{base}} \times 2^{\text{attempt}}) \times \text{random}(0.8, 1.2)$$

### Webhook Dead-Letter Queues (DLQ)
When receiving webhook callbacks (`shorts.clip.rendered` and `generation.completed` account webhooks, or a Commerce Bridge `commerce.job.completed` callback to your connection's `callback_url`):
1. **Immediate HTTP 200 Acknowledgment**: Return HTTP 200 within 5 seconds to prevent retries.
2. **Push to In-Memory Queue**: Offload heavy database writes, CDN invalidations, or video remuxing to a Celery or BullMQ worker queue.
3. **Dead-Letter Resiliency**: If downstream processing fails after 3 attempts, store the raw event in a DLQ table with the original `X-FotoHub-Signature` for manual replay.

---

## Recipe Catalog Index

Explore the detailed blueprints below for end-to-end code implementations, parameter tables, and production runbooks:

### Media & Video Automation
- **[Video to Viral Shorts](./video-to-shorts.md)** — Transform webinars, interviews, and long-form streams into vertical shorts with dynamic captions.
- **[Podcast to Viral Shorts Studio](./podcast-to-clips.md)** — Ingest 60-min podcast episodes, track multi-speaker dialogue in 9:16 stacked/pip layouts, and normalize to -14 LUFS.
- **[Automated UGC Video Ads](./ugc-video-campaigns.md)** — Ingest product URLs, generate 3 viral hooks, cast AI UGC actors, synthesize a voice-over, and render multi-scene ads.
- **[Video Sound Design & Foley](./video-sound-design.md)** — Detect visual kinetic cues, synthesize Foley effects, generate music, and apply sidechain ducking.
- **[Multilingual Lip-Sync Dubbing](./lip-sync-dubbing.md)** — Revoice actors across languages while matching exact mouth phonemes.

### Brand & Creative Studio
- **[Virtual Try-On Fashion Studio](./virtual-tryon-fashion.md)** — High-fidelity apparel draping with realistic folds, luxury studio backgrounds, and 4K super-resolution.
- **[Brand DNA & Virtual Influencers](./brand-dna-virtual-influencers.md)** — A consistent brand face across images.
- **[Automated Social Publisher](./social-auto-publisher.md)** — Schedule posts to your connected accounts with AI captions and read the analytics.

### Enterprise & E-Commerce
- **[2D Photo to AR 3D Assets](./image-to-3d.md)** — Convert a single photo into a textured 3D mesh, exported as `.glb` or Apple AR Quick Look `.usdz`.
- **[E-Commerce Catalog Automation](./ecommerce-catalog-automation.md)** — Ingest CSVs, strip backgrounds, generate multi-angle studio scenes, and sync with Shopify/WooCommerce.
- **[Document & Invoice Intelligence](./document-intelligence-pipeline.md)** — Read invoice images, extract fields as JSON and check the totals.
