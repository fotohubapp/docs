# Shopify Integration

The [fotohubapp/shopify-app](https://github.com/fotohubapp/shopify-app) repository holds TypeScript source for a Shopify library (`@fotohub/shopify`) and a self-hosted admin app. It is not published to npm and it is not in the Shopify App Store.

::: warning
Product texts, alt texts and upscaling through the Commerce Bridge are [not available at the moment](/integrations/commerce-bridge#job-kinds).
:::

## Installation

Requires Node.js 18+.

```bash
git clone https://github.com/fotohubapp/shopify-app.git
cd shopify-app
npm install
cp .env.example .env   # fill it in, or export the variables
npm run build
npm start              # http://127.0.0.1:8812
```

## Configuration

| Variable | Required | Description |
|----------|----------|-------------|
| `SHOPIFY_STORE` | yes | `my-store.myshopify.com` |
| `SHOPIFY_ACCESS_TOKEN` | yes | Admin API access token with `read_products`, `write_products`, `read_product_listings` |
| `FOTOHUB_API_KEY` | yes | Key from [fotohub.app/console](https://fotohub.app/console); can also be entered in Settings |
| `PORT` / `HOST` | no | Defaults `8812` / `127.0.0.1` |
| `PUBLIC_URL` | no | Public base URL; the app then registers `PUBLIC_URL/webhooks/fotohub` as the job callback |
| `DATA_DIR` | no | Where job and connection state is stored, default `./data` |

The server has no login of its own that you should rely on: keep it on loopback or behind an authenticated proxy.

## Bulk work

Bulk jobs (product photos, background removal, descriptions, alt text) go through the [Commerce Bridge](/integrations/commerce-bridge) with `platform: "shopify"`. Results arrive as drafts that you review before they are written to the store. You can also call the bridge from your own code without this app:

```typescript
const res = await fetch("https://apis.fotohub.app/v1/commerce/estimate", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ kind: "bg_remove", num_items: 50 }),
});
console.log(await res.json()); // cost_per_item_usd, total_cost_usd, balance_usd, sufficient
```

## Known limitations of the library

- Its direct text helpers (such as `generateProductDescription`) request a chat model the API no longer accepts. Use the [Chat API](/api/chat-llm).
- Its direct video helper has older model IDs. Pass a current one, or use the [Video API](/api/video-generation).
- The API returns images as objects with `id` and `url`; check what the direct image helpers put in `url` before writing it to a product.

## Links

- [GitHub: fotohubapp/shopify-app](https://github.com/fotohubapp/shopify-app)
- [Commerce Bridge](/integrations/commerce-bridge)
- [TypeScript SDK](/sdk/typescript)
