# Automated UGC Video Ad Pipeline

Render vertical UGC-style ads from a scene-by-scene blueprint with your API key.

---

## What needs a login, what takes an API key

Creative briefs, angle and script generation and the actor library are dashboard features that need a signed-in session. With an API key you use `https://apis.fotohub.app/v1/ugc/*`: create a project, save a blueprint, price it, render and poll. Write the script yourself or with the [Chat API](/api/chat-llm). Blueprint fields are described in [UGC Studio](/api/ugc-studio).

---

## Step-by-Step Implementation

```python
import os, time, requests

API = "https://apis.fotohub.app/v1/ugc"
H = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

document = {
    "actor_id": "<actor_id>",
    "scenes": [{"role": "hook", "text": "Stop scrolling if your skin feels dry..."}],
}


def call(method, path, **kw):
    r = requests.request(method, f"{API}{path}", headers=H, timeout=60, **kw)
    r.raise_for_status()
    return r.json()


print(call("POST", "/estimate", json={"document": document})["price"])

project_id = call("POST", "/projects", json={"title": "Serum launch"})["project"]["id"]
call("PUT", f"/projects/{project_id}/blueprint", json={"document": document})
job_id = call("POST", f"/projects/{project_id}/render",
              json={"variant_label": "v1", "idempotency_key": "serum-v1"})["job"]["id"]

while True:
    job = call("GET", f"/jobs/{job_id}")
    if job["terminal"]:
        break
    time.sleep(10)

print(job["job"]["state"], job.get("render"), job["cost_usd"])
```

The render is charged per delivered scene, so `cost_usd` on the job is the real total; the estimate is a quote.

## Several variants

There is no batch endpoint for API keys. Create one blueprint per variant and render each with its own `idempotency_key`; every render is priced and refused on its own.

## Publishing

The API returns a video URL. Download it and publish it with your own tools, and label it as AI generated where the platform requires.
