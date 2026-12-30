# E-Commerce Catalog Automation

Take a list of products with one photo each and produce, per product, a white-background picture, a set of
labels and a short description. It uses three public endpoints and no SDK.

To connect a shop (Shopify, WooCommerce and others) and write results back to it, use
[Commerce Bridge](/integrations/commerce-bridge) instead of building it yourself.

## Architectural Workflow

```mermaid
flowchart LR
    A["products.csv"] --> B["POST /v1/images/replace-background"]
    B --> C["POST /v1/ai/analyze/image"]
    C --> D["POST /v1/ai/chat/completions"]
    D --> E["results.csv"]
```

## Cost per product

| Step | USD |
|------|----:|
| White background | 0.214362 |
| Labels and colors | 0.003 |
| Description with `gpt-5.6-terra` | per token: $2 input, $12 output per 1M |

Check the current figures with [`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing). You pay from a USD
wallet, and failed operations are refunded. Image processing can run on servers in the United States.

## The script

`products.csv` has the columns `sku`, `name`, `image_url`.

::: code-group

```python [Python]
import csv
import os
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


def process(row: dict) -> dict:
    packshot = post("/v1/images/replace-background", {
        "image_url": row["image_url"],
        "background": "#ffffff",
        "output_format": "jpeg",
    })["output_url"]

    facts = post("/v1/ai/analyze/image", {
        "image_url": packshot,
        "features": ["labels", "colors"],
        "max_labels": 10,
    })
    labels = ", ".join(label["name"] for label in facts["labels"])

    chat = post("/v1/ai/chat/completions", {
        "model": "gpt-5.6-terra",
        "messages": [{
            "role": "user",
            "content": f"Write a 40-word shop description of '{row['name']}'. "
                       f"Visible labels: {labels}. Do not invent materials or sizes.",
        }],
    })
    return {
        "sku": row["sku"],
        "image": packshot,
        "labels": labels,
        "description": chat["choices"][0]["message"]["content"],
    }


with open("products.csv", newline="") as src, open("results.csv", "w", newline="") as dst:
    out = csv.DictWriter(dst, fieldnames=["sku", "image", "labels", "description"])
    out.writeheader()
    for row in csv.DictReader(src):
        try:
            out.writerow(process(row))
            dst.flush()
        except httpx.HTTPStatusError as err:
            if err.response.status_code == 402:
                raise  # the wallet is empty: stop the run
            print(row["sku"], err.response.status_code, err.response.text)
```

```typescript [TypeScript]
const API = "https://apis.fotohub.app";

async function post(path: string, body: object): Promise<any> {
  const res = await fetch(API + path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  return res.json();
}

async function processProduct(sku: string, name: string, imageUrl: string) {
  const packshot = (await post("/v1/images/replace-background", {
    image_url: imageUrl,
    background: "#ffffff",
    output_format: "jpeg",
  })).output_url;

  const facts = await post("/v1/ai/analyze/image", {
    image_url: packshot,
    features: ["labels", "colors"],
    max_labels: 10,
  });
  const labels = facts.labels.map((l: { name: string }) => l.name).join(", ");

  const chat = await post("/v1/ai/chat/completions", {
    model: "gpt-5.6-terra",
    messages: [{
      role: "user",
      content: `Write a 40-word shop description of '${name}'. Visible labels: ${labels}. ` +
        "Do not invent materials or sizes.",
    }],
  });

  return { sku, image: packshot, labels, description: chat.choices[0].message.content };
}

console.log(await processProduct("SKU-1", "Ceramic mug", "https://example.com/mug.jpg"));
```

:::

## Lifestyle scenes

For a scene behind the product, [Product Shot](/api/product-shot) keeps the product's own pixels and supports
batches (it is rolled out in stages). A reference-image model such as `dola-seedream-5-5-261028` with
`image_urls` also works, but it redraws the product, so check labels and logos.

## Running at scale

- Process a few products in parallel and back off on `429`; see [Rate Limits](/api/rate-limits).
- Record finished SKUs and skip them on a re-run, so you are not charged twice.
- Cap the month's spend with [`PUT /v1/billing/overage-limit`](/api/billing).
- Review generated copy before publishing it.

## Related

- [Commerce Bridge](/integrations/commerce-bridge)
- [Background Removal Pro](/api/background-removal)
- [Image Analysis](/api/image-analysis)
