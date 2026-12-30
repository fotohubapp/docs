# n8n Integration

Use [n8n](https://n8n.io) with FOTOhub through the built-in **HTTP Request** and **Webhook** nodes. There is no FOTOhub community node on npm, so do not try to install one from **Settings → Community nodes**.

## Authentication

Create an API key at [fotohub.app/console](https://fotohub.app/console). In n8n create a credential of type **Header Auth**:

| Field | Value |
|-------|-------|
| Name | `Authorization` |
| Value | `Bearer fh_live_your_api_key` |

In every HTTP Request node set **Authentication** to **Generic Credential Type**, **Generic Auth Type** to **Header Auth**, and pick this credential.

## Generate an image

| HTTP Request setting | Value |
|----------------------|-------|
| Method | `POST` |
| URL | `https://apis.fotohub.app/v1/ai/generate/image` |
| Send Body | on |
| Body Content Type | JSON |
| Specify Body | Using JSON |
| Options → Timeout | `180000` |

Body (switch the field to **Expression**):

```json
{{ JSON.stringify({ model: "seedream-5-0-260128", prompt: $json.prompt }) }}
```

The response has `images[0].url` and `cost_usd`. In the next node use <span v-pre>`{{ $json.images[0].url }}`</span>. The link is signed and expires, so download the file or store it right away.

## Remove a background

Same settings, URL `https://apis.fotohub.app/v1/images/remove-background`, body:

```json
{{ JSON.stringify({ image_url: $json.image_url, output_format: "png" }) }}
```

The result is in `output_url`.

## Asynchronous jobs (video)

1. **HTTP Request**: `POST https://apis.fotohub.app/v1/ai/generate/video` with body <span v-pre>`{{ JSON.stringify({ model: "seedance-2-0-mini", prompt: $json.prompt }) }}`</span>. The answer holds `job_id` and `status`.
2. **Wait**: 10 seconds.
3. **HTTP Request**: <span v-pre>`GET https://apis.fotohub.app/v1/ai/generate/video/{{ $('Submit video').item.json.job_id }}`</span> (replace `Submit video` with the name of your first node).
4. **Switch** on <span v-pre>`{{ $json.status }}`</span>: `completed` continues with <span v-pre>`{{ $json.video_url }}`</span>, `failed` goes to your error branch, anything else loops back to **Wait**.

See [Video Generation](/api/video-generation) for parameters.

## Webhook trigger

1. Add a **Webhook** node: method `POST`, **Options → Raw Body** on. Copy its production URL (it must be public HTTPS).
2. Register it once, with a key that has write access:

```bash
curl -X POST https://apis.fotohub.app/v1/console/webhooks \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "n8n", "url": "https://your-n8n.example.com/webhook/fotohub", "events": ["generation.completed", "generation.failed"]}'
```

3. Save the `secret` from the answer (shown once) as the environment variable `FOTOHUB_WEBHOOK_SECRET` on your n8n server, and allow the crypto module with `NODE_FUNCTION_ALLOW_BUILTIN=crypto`.
4. After the Webhook node add a **Code** node that checks the signature:

```javascript
const crypto = require("crypto");
const raw = await this.helpers.getBinaryDataBuffer(0, "data");
const expected = crypto.createHmac("sha256", $env.FOTOHUB_WEBHOOK_SECRET).update(raw).digest("hex");
const got = $input.first().json.headers["x-fotohub-signature"];
if (got !== expected) throw new Error("Invalid FOTOhub signature");
return [{ json: JSON.parse(raw.toString("utf8")) }];
```

If your n8n instance blocks `$env` in Code nodes, set `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`. Event names and payloads are in [Webhooks](/api/webhooks).

## Errors

A `402` means the prepaid wallet is too low, `429` means slow down (turn on **Retry On Fail**). See [Errors](/api/errors).
