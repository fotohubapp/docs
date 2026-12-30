# Virtual Try-On & E-Commerce Fashion Studio

Turn a garment packshot and a model photo into an on-model catalogue picture: try the garment on, put a clean
background behind the result, and tidy up the face. Every step is one HTTP call, so it fits any backend.

## Architectural Workflow

```mermaid
flowchart LR
    A["Model photo + garment packshot"] --> B["POST /v1/ai/tryon"]
    B --> C["GET /v1/ai/tryon/{job_id}"]
    C --> D["POST /v1/images/replace-background"]
    D --> E["POST /v1/images/face-restore (optional)"]
    E --> F["Your shop"]
```

## Cost per finished look

| Step | Endpoint | USD |
|------|----------|----:|
| Try-on, one image | `POST /v1/ai/tryon` | 0.064309 |
| Studio background | `POST /v1/images/replace-background` | 0.214362 |
| Face restore (optional) | `POST /v1/images/face-restore` | 0.080386 |
| **Total** | | **0.359057** |

Prices come from [`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing), which is the figure that counts.
Skip the background step if your model photo already has the backdrop you want.

## Before you start

- Use pictures of people who agreed to it. See [Try-On consent rules](/api/tryon).
- Images are public `https` URLs.
- A flat-lay packshot of the garment gives the best result. If the garment photo has a busy background, run
  [`remove-background`](/api/background-removal) on it first ($0.107181).
- Only tops, bottoms and one-pieces work. Shoes and hats do not.
- Processing can run on servers in the United States.

## Full example

::: code-group

```python [Python]
import os
import time
import httpx

api = httpx.Client(
    base_url="https://apis.fotohub.app",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    timeout=180,
)


def post(path: str, body: dict) -> dict:
    res = api.post(path, json=body)
    res.raise_for_status()
    return res.json()


def try_on(person_url: str, garment_url: str, category: str) -> str:
    job = post("/v1/ai/tryon", {
        "person_image_url": person_url,
        "garment_image_url": garment_url,
        "category": category,
    })
    for _ in range(90):
        time.sleep(3)
        state = api.get(f"/v1/ai/tryon/{job['job_id']}").json()
        if state["status"] == "completed":
            return state["images"][0]
        if state["status"] == "failed":
            raise RuntimeError(state["error"])  # the charge is refunded
    raise TimeoutError(job["job_id"])


render = try_on("https://example.com/model.jpg", "https://example.com/shirt.jpg", "tops")
studio = post("/v1/images/replace-background", {"image_url": render, "background": "#f5f5f5"})
final = post("/v1/images/face-restore", {"image_url": studio["output_url"]})
print(final["output_url"])
```

```typescript [TypeScript]
const API = "https://apis.fotohub.app";
const headers = {
  Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
  "Content-Type": "application/json",
};

async function call(path: string, body?: object): Promise<any> {
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  return res.json();
}

async function tryOn(person: string, garment: string, category: string): Promise<string> {
  const job = await call("/v1/ai/tryon", {
    person_image_url: person,
    garment_image_url: garment,
    category,
  });
  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const state = await call(`/v1/ai/tryon/${job.job_id}`);
    if (state.status === "completed") return state.images[0];
    if (state.status === "failed") throw new Error(state.error);
  }
  throw new Error("try-on timed out");
}

const render = await tryOn("https://example.com/model.jpg", "https://example.com/shirt.jpg", "tops");
const studio = await call("/v1/images/replace-background", { image_url: render, background: "#f5f5f5" });
const final = await call("/v1/images/face-restore", { image_url: studio.output_url });
console.log(final.output_url);
```

:::

## Two-piece outfits

Send `garments` with exactly one top and one bottom instead of the single garment fields. The price is $0.128617.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/tryon" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "person_image_url": "https://example.com/model.jpg",
    "garments": [
      {"garment_image_url": "https://example.com/shirt.jpg", "category": "tops"},
      {"garment_image_url": "https://example.com/trousers.jpg", "category": "bottoms"}
    ]
  }'
```

## Running a whole catalogue

- Run a few looks in parallel and back off on `429`; see [Rate Limits](/api/rate-limits).
- Save each `job_id` before polling. Submitting again creates a new, separately charged job.
- Look at the results before publishing them, and label them as visualisations.

## Related

- [Virtual Try-On API](/api/tryon)
- [Background Removal Pro](/api/background-removal)
- [Product Shot](/api/product-shot) for packshots without a model
