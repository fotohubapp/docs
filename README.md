<p align="center">
  <img src="https://static.fotohub.app/brand/fotohub-logo-dark.png" alt="FOTOhub" width="280" />
</p>

<h3 align="center">Official Documentation for the FOTOhub AI Platform</h3>

<p align="center">
  <a href="https://docs.fotohub.app">docs.fotohub.app</a> &nbsp;|&nbsp;
  <a href="https://fotohub.app">Platform</a> &nbsp;|&nbsp;
  <a href="https://fotohub.app/console">Console</a>
</p>

---

## About

Source for the [FOTOhub developer documentation](https://docs.fotohub.app) — covering AI models, cloud computing, storage, agent workflows, and the full platform API.

Built with [VitePress](https://vitepress.dev), deployed on nginx at `docs.fotohub.app`.

## Local Development

```bash
# Install dependencies
npm install

# Start dev server (hot-reload at localhost:5173)
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

Every build first checks that the MCP pages agree on which tools start a job and which tool checks it. To compare the pages with the server as well, save its `tools/list` answer and run `npm run check:mcp -- tools.json`.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [VitePress](https://vitepress.dev) 1.6+ |
| UI | Vue 3, custom theme |
| Styling | CSS custom properties |
| Search | VitePress local search |
| Deploy | nginx on dedicated server |
| CDN | Cloudflare |

## Documentation Structure

```
docs-site/
├── index.md                 # Landing page
├── api/                     # API Reference
│   ├── getting-started.md   #   Introduction & setup
│   ├── authentication.md    #   Auth & API keys
│   ├── image-generation.md  #   Image generation
│   ├── video-generation.md  #   Video generation
│   ├── music-audio.md       #   Music, TTS, speech-to-text
│   ├── chat-llm.md          #   Chat completions (token billing)
│   ├── gabriel-ai.md        #   Gabriel AI orchestrator
│   ├── shorts-clips.md      #   AI Shorts pipeline
│   ├── billing.md           #   Wallet and pricing
│   ├── models.md            #   Full model catalog
│   └── ...                  #   plus editing, analysis, agents, storage,
│                            #   compute, webhooks, rate-limits, errors, etc.
├── sdk/                     # SDK Documentation
│   ├── python.md            #   Python SDK (fotohub on PyPI)
│   ├── typescript.md        #   TypeScript SDK (fotohub on npm)
│   ├── go.md                #   Go usage (REST)
│   ├── php.md               #   PHP usage (REST)
│   └── examples.md          #   Code examples & recipes
├── guides/                  # Guides
│   ├── quickstart.md        #   5-minute quickstart
│   ├── architecture.md      #   Platform architecture overview
│   ├── pricing.md           #   Pricing & cost optimization
│   ├── mcp-integration.md   #   MCP server integration
│   └── ...                  #   plus token-billing, webhooks, migration,
│                            #   best-practices, compare, and more
├── integrations/            # Integration guides
│   └── ...                  #   MCP, automation platforms, frameworks
├── product/                 # Product pages
│   └── our-ai-models.md     #   Model line-up overview
└── .vitepress/
    ├── config.ts            # VitePress configuration
    └── theme/               # Custom theme overrides
```

## Contributing

### Adding a New Page

1. Create a `.md` file in the appropriate directory (`api/`, `sdk/`, or `guides/`).
2. Add frontmatter with title and description:
   ```yaml
   ---
   title: Your Page Title
   description: Brief description for SEO.
   ---
   ```
3. Register the page in `.vitepress/config.ts` under the relevant sidebar section.
4. Build locally to verify: `npm run build`

### Style Guidelines

- Use standard Markdown with VitePress extensions (containers, code groups, badges).
- API endpoints: use `## POST /v1/{resource}` headings (a real path, not a literal placeholder).
- Include request/response examples with syntax-highlighted code blocks.
- Add `:::tip`, `:::warning`, or `:::danger` containers for callouts.

## SDKs

| SDK | Package | Install |
|-----|---------|---------|
| Python | [fotohub](https://pypi.org/project/fotohub/) | `pip install fotohub` |
| TypeScript | [fotohub](https://www.npmjs.com/package/fotohub) | `npm install fotohub` |

## License

[MIT](https://github.com/fotohubapp/docs/blob/main/LICENSE) — Copyright 2026 FOTOhub
