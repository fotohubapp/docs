# SDK Examples

Short recipes for the published SDKs: `pip install fotohub` and `npm install fotohub`. Every call
here is paid from your wallet. Set the key first:

```bash
export FOTOHUB_API_KEY="fh_live_your_api_key"
```

Full method references: [Python](/sdk/python) and [TypeScript](/sdk/typescript).

## Batch product photography

Price the batch first, then generate. Start only when the estimate is both `sufficient` and `priced`.

```python
import os
from fotohub import FotoHub, FotoHubError

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])

products = ["ceramic mug", "leather wallet", "desk lamp"]

estimate = client.estimate_cost([
    {"type": "generate_image", "model": "seedream-5-0-260128", "count": len(products)},
])
if not (estimate["sufficient"] and estimate["priced"]):
    raise SystemExit(f"Not starting: {estimate}")

for product in products:
    try:
        result = client.generate_image(
            f"Studio product photo of a {product}, seamless white background",
            model="seedream-5-0-260128",
        )
    except FotoHubError as error:
        print(product, "failed:", error)
        continue
    image = result["images"][0]
    print(product, image if isinstance(image, str) else image["url"])
```

## Enhance a prompt, then generate

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const prompt = await client.enhancePrompt("a fox in the snow");
const result = await client.generateImage({ prompt, model: "seedream-5-0-260128" });
console.log(result.images[0]);
```

## Image to video

```python
import os
from fotohub import FotoHub

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])

video = client.generate_seedance(
    "The camera slowly orbits the product",
    model="seedance-2-0-mini",
    image_url="https://example.com/product.png",
    duration=5,
)
print(video["video_url"])
```

## Narration and music

```python
import os
from fotohub import FotoHub

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])

voice = client.generate_speech("Meet the new collection.", model="grok", language="en")
music = client.generate_music("Warm acoustic bed, no vocals", duration=30)
print(voice["audio_url"])
print(music["audio_url"])
```

## Background removal for a folder of URLs

Direct request: `removeBackground()` in 1.10.0 is refused with `400`. $0.107181 per image.

```typescript
const urls = ["https://example.com/a.jpg", "https://example.com/b.jpg"];

for (const image_url of urls) {
  const res = await fetch("https://apis.fotohub.app/v1/images/remove-background", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ image_url }),
  });
  if (res.status === 402) break; // top up, then resume
  const result = await res.json();
  console.log(image_url, res.ok ? result.output_url : result);
}
```

## Text to 3D

```python
import os
from fotohub import FotoHub

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])

model = client.generate_3d(
    mode="text-to-3d",
    model="fh-text-3d",
    prompt="a low-poly wooden chair",
    format="glb",
)
print(model["url"])
```

## Watch the wallet

```python
import os
from fotohub import FotoHub

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])

balance = client.get_balance()["wallet"]["balance_usd"]
if balance < 5:
    print(f"Low balance: ${balance:.2f} - top up at https://fotohub.app/console/wallet")

for row in client.get_transactions(page=1)["data"][:10]:
    print(row["created_at"], row["type"], row["amount_usd"], row["description"])
```

## Receive webhooks

Register once, keep the returned `secret`, and verify every delivery against the raw body.

```python
import os
from fotohub import FotoHub

client = FotoHub(api_key=os.environ["FOTOHUB_API_KEY"])

hook = client.create_webhook(
    "Production",
    "https://api.yourapp.com/webhooks/fotohub",
    ["generation.completed", "generation.failed"],
)
print(hook["secret"])  # shown once
```

```python
import hashlib
import hmac
import json
import os

from flask import Flask, abort, request

app = Flask(__name__)


@app.post("/webhooks/fotohub")
def fotohub_webhook():
    raw = request.get_data()
    expected = hmac.new(
        os.environ["FOTOHUB_WEBHOOK_SECRET"].encode(), raw, hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected, request.headers.get("X-FotoHub-Signature", "")):
        abort(401)
    event = json.loads(raw)
    print(event["event"], event["data"])
    return "", 200
```

See [Webhooks](/guides/webhooks) for the event list and retries.

## More

- [Batch processing](/guides/batch-processing)
- [Error handling](/guides/error-handling)
- [Examples repository](https://github.com/fotohubapp/examples)
