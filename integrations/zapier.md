# Zapier & Make Integration

There is no FOTOhub app in Zapier or Make. Connect with their generic HTTP steps: **Webhooks by Zapier** in Zapier and the **HTTP** module in Make.

Create an API key at [fotohub.app/console](https://fotohub.app/console).

## Generate an image in Zapier

Add the action **Webhooks by Zapier → Custom Request**:

| Field | Value |
|-------|-------|
| Method | `POST` |
| URL | `https://apis.fotohub.app/v1/ai/generate/image` |
| Data | `{"model": "seedream-5-0-260128", "prompt": "a ceramic mug on a linen tablecloth"}` |
| Headers | `Authorization` = `Bearer fh_live_your_api_key`, `Content-Type` = `application/json` |

The answer holds `images[0].url` and `cost_usd`. The link is signed and expires, so save the file in the next step. Zapier stops waiting after a while, so prefer fast models.

## Remove a background

POST to `https://apis.fotohub.app/v1/images/remove-background`:

```json
{ "image_url": "https://example.com/product.jpg", "output_format": "png" }
```

The result is in `output_url`.

## Video (asynchronous)

1. Custom Request `POST https://apis.fotohub.app/v1/ai/generate/video` with `{"model": "seedance-2-0-mini", "prompt": "..."}`. Keep `job_id`.
2. **Delay by Zapier**: a few minutes.
3. Custom Request `GET https://apis.fotohub.app/v1/ai/generate/video/{job_id}`. When `status` is `completed`, use `video_url`.

## Receiving events

Create a **Webhooks by Zapier → Catch Raw Hook** trigger, then register its URL:

```bash
curl -X POST https://apis.fotohub.app/v1/console/webhooks \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "zapier", "url": "https://hooks.zapier.com/hooks/catch/000000/abcdef/", "events": ["generation.completed", "generation.failed"]}'
```

The delivery is signed with `X-FotoHub-Signature`. Verify it in a Code step before acting on the data, see [signature verification](/api/webhooks#security-signature-verification).

## Make (Integromat)

Use **HTTP → Make a request** with the same method, URL, headers and JSON body, and set **Parse response** on. For events use **Webhooks → Custom webhook** and register its URL as above.

## Links

- [API Authentication](/api/authentication)
- [Image Generation API](/api/image-generation)
- [Webhooks](/api/webhooks)
- [n8n](/integrations/n8n)
