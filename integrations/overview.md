# Integrations

Connect FOTOhub AI to your store or CMS. Generate product photography, remove and replace backgrounds, write product copy, and process an entire catalog without leaving your admin.

## Supported platforms

| Platform | Type | Bulk jobs | Draft review | Descriptions | Variants | Status |
|----------|------|:---------:|:------------:|:------------:|:--------:|--------|
| [Magento 2](/integrations/magento) | Magento module | yes | yes | yes | yes | Stable |
| [WooCommerce](/integrations/woocommerce) | WordPress plugin | yes | yes | yes | yes | Stable |
| [WordPress](/integrations/wordpress) | Plugin | yes | yes | yes | — | Stable |
| [PrestaShop](/integrations/prestashop) | PS 8 module | yes | yes | yes | yes | Stable |
| [Shopify](/integrations/shopify) | TypeScript source | yes | yes | yes | yes | Stable |
| [BigCommerce](/integrations/bigcommerce) | Node app | yes | yes | yes | yes | Stable |
| [Shoper](/integrations/shoper) | Node app | yes | yes | yes | partial | Stable |
| [n8n](/integrations/n8n) | HTTP Request node | — | — | yes | — | Manual setup |
| [MCP](/integrations/mcp) | AI assistants | — | — | yes | — | Stable |
| [Zapier / Make](/integrations/zapier) | HTTP steps | — | — | yes | — | Manual setup |

**Also covered without extra work:** Adobe Commerce Cloud uses the same APIs as Magento Open Source, so the Magento module works there. Shopify Plus uses the same Admin API as standard Shopify.

::: info What Stable means here
Every integration above is a production-ready **self-hosted** app or plugin that you install and run against your own store. None of them is a marketplace listing yet — Shopify App Store, BigCommerce Marketplace and the Shoper app store each require an OAuth install flow we have not built, so you connect with your own store credentials rather than installing from a storefront.

**Shoper variants** are marked *partial* deliberately: variant option data is read and folded into the generated image's alt text, but Shoper stores images per product rather than per stock row, so a variant does not get its own separate gallery image. Enable it with the variant toggle in the job wizard.

**n8n, Zapier and Make** have no FOTOhub app. You call the API with their generic HTTP steps.
:::

## How it works

Every integration is a thin client over one shared backend, the **Commerce Bridge**. The plugin knows how to read and write its own platform; the bridge owns everything else.

```
  Your store admin                Commerce Bridge                FOTOhub core
┌────────────────────┐        ┌──────────────────────┐        ┌────────────────┐
│ product picker     │──REST─▶│ queue + fan-out      │──HTTP─▶│ image models   │
│ preset selector    │        │ per-item retry       │        │ LLM copy       │
│ progress UI        │◀─poll──│ preset library       │        │ billing        │
│ draft review       │        │ cost preflight       │        └────────────────┘
│ write-back         │◀─hook──│ signed callbacks     │
└────────────────────┘        └──────────────────────┘
```

That split is why every store plugin behaves the same way: the same presets, the same USD costs, the same retry semantics. Preset and pricing updates reach every store without a plugin release.

If you are building your own integration, the bridge is a documented public API — see the [Commerce Bridge reference](/integrations/commerce-bridge).

## What every integration gives you

**Bulk with a safety net.** Submit up to 500 products per job. Each product is processed independently, so one bad SKU does not sink the batch. Failed items retry on their own, and **Retry failed only** never charges you twice for products that already succeeded.

**Cost known upfront.** Before a job starts you see *"N products × M images = $X USD, you have $Y USD"*. If your balance is short you get a clear refusal instead of a run that dies halfway through your catalog. When wallet funds do run out mid-job, the batch parks itself safely rather than failing ungracefully — top up and retry to resume.

**Nothing goes live unreviewed.** Results land as drafts. Images show a before/after comparison, copy shows a word-level diff against the current text. Approve individually or in bulk. Approval is the only write path, so a bad preset costs wallet balance but never damages your catalog.

**Copy that matches the product.** Descriptions are generated from real product data — title, category, attributes, price — in 6 tones and 3 languages (English, Polish, German), covering title, short and long description, SEO meta, alt text, FAQ and JSON-LD.

## Preset library

Presets compose along separate axes (bundles, backgrounds, scenes, lighting, composition, channels, tones) instead of being a flat list of prompts. They have English and Polish names. The live list is `GET https://apis.fotohub.app/v1/commerce/presets`; see the [bridge reference](/integrations/commerce-bridge#preset-library).

## Models

Image jobs take any public image model ID. The live list with prices is `GET https://apis.fotohub.app/v1/models`; `seedream-5-0-260128` ($0.0315 per image) is the default. Some plugin drop-downs still list switched-off models, which answer `400`; pick one from the live list.

## Getting started

1. **Get an API key** at [fotohub.app/console](https://fotohub.app/console)
2. **Install the integration** for your platform from the table above
3. **Connect** — paste the key, the plugin validates it and shows your balance
4. **Try a small batch first** — three or four products, so you can judge a preset before committing budget to the whole catalog
5. **Review the drafts**, approve what works, and scale up

::: tip Validate presets on a handful of products
Presets behave differently across product categories. A ten-product trial costs only a few cents and tells you far more than reading preset names.
:::

## Other platforms

There is no plugin for platforms not in the table. The [Commerce Bridge API](/integrations/commerce-bridge) is public, and you can register such a store with `platform: "custom"`.

## Building your own

- **[Commerce Bridge API](/integrations/commerce-bridge)** — bulk jobs, presets, webhooks
- **[Python SDK](/sdk/python)** — `pip install fotohub`
- **[TypeScript SDK](/sdk/typescript)** — `npm install fotohub`
- **[PHP SDK](/sdk/php)** — source on GitHub
- **[REST API](/api/getting-started)** — direct HTTP

All integration source is public at [github.com/fotohubapp](https://github.com/fotohubapp).
