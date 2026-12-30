---
title: Brand Engine API Reference
description: Read and write your FOTOhub brand kits (colours, fonts, voice, logos) with an API key.
---

# Brand Engine API

A brand kit holds a brand's colours, fonts, voice, keywords, guidelines and logos. With an API key you can create, read and update kits and add logos. These calls are free.

**Base URL:** `https://apis.fotohub.app/v1/brand` · **Auth:** `Authorization: Bearer YOUR_API_KEY`

::: warning Two different prefixes
`/v1/brand/*` accepts API keys and is the API described here. `/brand/v1/*` is the backend of the web app: it accepts only the session token of a signed-in user, and an API key gets `401`.
:::

Brand faces, DNA and colour extraction, compliance checks, on-brand text, templates, guideline sections and mood boards are available in the web app, not to API keys.

## Endpoints

| Method | Path | What it does |
|--------|------|--------------|
| `GET` | `/v1/brand/brands` | List brands (`limit` 1-100, default 50; `offset`) |
| `POST` | `/v1/brand/brands` | Create a brand |
| `GET` | `/v1/brand/brands/{brand_id}` | The full kit, including logos |
| `PUT` | `/v1/brand/brands/{brand_id}` | Change any fields of the kit |
| `POST` | `/v1/brand/brands/{brand_id}/logos` | Add a logo from a public HTTPS URL |

Writing needs a key with write access. There is no delete route for API keys.

## Kit fields

| Field | Type | Limit |
|-------|------|-------|
| `name` | string | Required on create, 1-100 characters |
| `description` | string | 1,000 |
| `industry` | string | 120 |
| `brand_voice` | string | 1,500 |
| `target_audience` | string | 600 |
| `primary_color`, `secondary_color`, `accent_color` | string | `#RRGGBB` |
| `color_palette` | string[] | 16 colours, `#RRGGBB` |
| `typography` | object | Role to font family, for example `{"heading": "Poppins", "body": "Inter"}`; 2,000 characters as JSON |
| `keywords` | string[] | 40 |
| `guidelines` | string | 6,000 |

Font files cannot be uploaded through the API.

## Create a brand and add a logo

```python
import os
import requests

API = "https://apis.fotohub.app/v1/brand"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

brand = requests.post(f"{API}/brands", headers=HEADERS, json={
    "name": "Acme",
    "primary_color": "#0F172A",
    "typography": {"heading": "Poppins", "body": "Inter"},
    "brand_voice": "Plain and friendly.",
})
brand.raise_for_status()
brand_id = brand.json()["id"]

logo = requests.post(f"{API}/brands/{brand_id}/logos", headers=HEADERS, json={
    "logo_url": "https://example.com/logo.png",
    "type": "primary",
})
logo.raise_for_status()
print(logo.json()["file_url"])
```

Logo fields: `logo_url` (required; PNG, JPEG, WebP or GIF up to 20 MB), `name`, `type` (`primary`, `secondary`, `icon`, `wordmark` and similar), `background`, `usage_context`.

## Read a kit

```typescript
const res = await fetch("https://apis.fotohub.app/v1/brand/brands/YOUR_BRAND_ID", {
  headers: { Authorization: "Bearer YOUR_API_KEY" },
});
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const kit = await res.json();
console.log(kit.primary_color, kit.typography, kit.logos);
```

To use a kit in generation, read it and put the colours, voice and logo URL into your prompt or reference images: generation endpoints do not take a brand id.

## Errors

| HTTP | `detail.error` | Meaning |
|------|----------------|---------|
| `400` | `logo_unreachable` | `logo_url` could not be fetched |
| `401` | | Missing or invalid key |
| `404` | `not_found` | No such brand on this account |
| `413` | `logo_too_large` | Logo over 20 MB |
| `422` | `no_fields` or a validation list | Invalid request |
| `424` | `upstream_timeout`, `upstream_unavailable` | Temporarily unavailable; retry later |
