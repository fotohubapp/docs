import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'
import { mcpPagesCheck } from '../scripts/check-mcp.mjs'
import { writeLlms } from '../scripts/llms.mjs'

export default defineConfig({
  title: 'FOTOhub Docs',
  description: 'API Reference, SDKs, and Guides for the FOTOhub AI Platform',
  lang: 'en-US',
  cleanUrls: true,
  srcExclude: ['README.md'],
  lastUpdated: true,

  buildEnd(site) {
    writeLlms(site.srcDir, site.outDir, site.userConfig.themeConfig.sidebar)
  },

  // Here and not only in package.json, so `npx vitepress build` runs the check too.
  vite: { plugins: [mcpPagesCheck(fileURLToPath(new URL('..', import.meta.url)))] },

  head: [
    ['link', { rel: 'icon', href: '/favicon.ico' }],
    ['meta', { name: 'theme-color', content: '#7c3aed' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'FOTOhub Docs' }],
    ['meta', { property: 'og:title', content: 'FOTOhub Developer Docs: AI Models, One API' }],
    ['meta', { property: 'og:description', content: 'Generate images, video, music, speech, 3D and chat through one API. SDKs for Python and TypeScript.' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    // Geist (UI/display) + Geist Mono (code, labels, figures) — one family, two
    // widths, so the hero is a plain neutral grotesque with straight terminals.
    // Inter/JetBrains Mono was the original pair (the default of every generated
    // docs theme); Schibsted Grotesk replaced it but its slanted terminals and
    // narrow 'g' read as crooked at 66px. Geist is also what status.fotohub.app
    // uses, so the two properties now read as one product.
    ['link', { href: 'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;800;900&family=Geist+Mono:wght@400;500;600&display=swap', rel: 'stylesheet' }],
  ],

  themeConfig: {
    logo: {
      light: '/logo-light.png',
      dark: '/logo-dark.png',
    },
    siteTitle: false,

    nav: [
      { text: 'Home', link: '/' },
      { text: 'API', link: '/api/getting-started' },
      { text: 'SDKs', link: '/sdk/python' },
      { text: 'Integrations', link: '/integrations/overview' },
      { text: 'Guides', link: '/guides/quickstart' },
      { text: 'Recipes', link: '/recipes/overview' },
      { text: 'Compute', link: '/compute/overview' },
      { text: 'Product', link: '/product/our-ai-models' },
      {
        text: 'Resources',
        items: [
          { text: 'System Status', link: 'https://status.fotohub.app' },
          { text: 'OpenAPI (JSON)', link: 'https://docs.fotohub.app/openapi.json' },
          { text: 'llms.txt', link: 'https://docs.fotohub.app/llms.txt' },
          { text: 'Changelog', link: '/changelog' },
          { text: 'Community', link: 'https://discord.gg/fotohub' },
        ],
      },
    ],

    sidebar: {
      '/api/': [
        {
          text: 'Getting Started',
          items: [
            { text: 'Introduction', link: '/api/getting-started' },
            { text: 'API Surface Map', link: '/api/surface-map' },
            { text: 'Authentication', link: '/api/authentication' },
            { text: 'Playground', link: '/api/playground' },
            { text: 'Rate Limits', link: '/api/rate-limits' },
            { text: 'Error Handling', link: '/api/errors' },
          ],
        },
        {
          text: 'AI Generation',
          items: [
            { text: 'Image Generation', link: '/api/image-generation' },
            { text: 'Virtual Try-On', link: '/api/tryon' },
            { text: 'Character Studio', link: '/api/characters' },
            { text: 'Product Shot', link: '/api/product-shot' },
            { text: 'IDA Q Image', link: '/api/ida-q' },
            { text: 'Video Generation', link: '/api/video-generation' },
            { text: 'Avatar & Motion Transfer', link: '/api/avatar-motion' },
            { text: '3D Generation', link: '/api/3d-generation' },
            { text: 'Music & Audio', link: '/api/music-audio' },
            { text: 'Music Edits', link: '/api/music-edit' },
            { text: 'Voice Agents', link: '/api/voice-agents' },
            { text: 'Realtime Voice', link: '/api/realtime-voice' },
            { text: 'Chat / LLM', link: '/api/chat-llm' },
            { text: 'Image Editing', link: '/api/image-editing' },
            { text: 'Background Removal Pro', link: '/api/background-removal' },
            { text: 'Image Analysis', link: '/api/image-analysis' },
            { text: 'Document Intelligence', link: '/api/document-intelligence' },
          ],
        },
        {
          text: 'Video & Shorts',
          items: [
            { text: 'Video Editing', link: '/api/video-editing' },
            { text: 'Video Timeline API', link: '/api/video-timeline' },
            { text: 'Video Edit by Chat', link: '/api/video-edit' },
            { text: 'Shorts & Clips', link: '/api/shorts-clips' },
            { text: 'Story Studio', link: '/api/story-studio' },
            { text: 'Lip-Sync', link: '/api/lip-sync' },
            { text: 'AI Video (Motion, Avatar, Dub)', link: '/api/ai-video' },
          ],
        },
        {
          text: 'Advanced Processing',
          items: [
            { text: 'Image Processing', link: '/api/image-processing' },
            { text: 'Voice Cloning', link: '/api/voice-cloning' },
            { text: 'OCR & Documents', link: '/api/ocr-documents' },
            { text: 'Upscale Pro', link: '/api/upscale-pro' },
            { text: 'Render API', link: '/api/render' },
            { text: 'CPU Tools', link: '/api/cpu-tools' },
          ],
        },
        {
          text: 'Platform',
          items: [
            { text: 'Compute Jobs', link: '/api/compute-jobs' },
            { text: 'Gabriel AI', link: '/api/gabriel-ai' },
            { text: 'Agent Workflows', link: '/api/agents' },
            { text: 'Agent Node Catalog', link: '/api/agent-nodes' },
            { text: 'Cloud Computing', link: '/api/cloud-computing' },
            { text: 'S3 Storage', link: '/api/storage' },
            { text: 'Usage & Analytics', link: '/api/usage-analytics' },
            { text: 'Console API', link: '/api/console-api' },
            { text: 'Billing & Pricing', link: '/api/billing' },
            { text: 'Webhooks', link: '/api/webhooks' },
            { text: 'Output Destinations (BYOB)', link: '/api/destinations' },
            { text: 'Brand Engine', link: '/api/brand-engine' },
            { text: 'Social Studio', link: '/api/social-studio' },
            { text: 'UGC Studio', link: '/api/ugc-studio' },
            { text: 'MCP Integration', link: '/api/mcp' },
            { text: 'Models Catalog', link: '/api/models' },
          ],
        },
      ],
      '/sdk/': [
        {
          text: 'SDKs',
          items: [
            { text: 'Python SDK', link: '/sdk/python' },
            { text: 'TypeScript SDK', link: '/sdk/typescript' },
            { text: 'PHP (cURL)', link: '/sdk/php' },
            { text: 'Examples', link: '/sdk/examples' },
            { text: 'Go (net/http)', link: '/sdk/go' },
          ],
        },
      ],
      '/integrations/': [
        {
          text: 'Integrations',
          items: [
            { text: 'Overview', link: '/integrations/overview' },
            { text: 'Commerce Bridge API', link: '/integrations/commerce-bridge' },
            { text: 'Magento 2', link: '/integrations/magento' },
            { text: 'WooCommerce', link: '/integrations/woocommerce' },
            { text: 'WordPress', link: '/integrations/wordpress' },
            { text: 'PrestaShop', link: '/integrations/prestashop' },
            { text: 'Shopify', link: '/integrations/shopify' },
            { text: 'BigCommerce', link: '/integrations/bigcommerce' },
            { text: 'Shoper', link: '/integrations/shoper' },
            { text: 'n8n', link: '/integrations/n8n' },
            { text: 'Zapier & Make', link: '/integrations/zapier' },
          ],
        },
        {
          // MCP gets its own group: the three clients connect in genuinely
          // different ways (directory app, custom connector, config file) and
          // bill differently depending on whether you signed in or pasted a key.
          text: 'AI assistants (MCP)',
          items: [
            { text: 'Overview', link: '/integrations/mcp' },
            { text: 'FOTOhub in ChatGPT', link: '/integrations/mcp-chatgpt' },
            { text: 'FOTOhub in Claude', link: '/integrations/mcp-claude' },
            { text: 'IDE setup (Cursor, VS Code, Cline)', link: '/integrations/mcp-ide-setup' },
            { text: 'Protocol reference', link: '/api/mcp' },
          ],
        },
      ],
      '/product/': [
        {
          text: 'Product',
          items: [
            { text: 'Our AI Models', link: '/product/our-ai-models' },
            { text: 'Gabriel', link: '/product/our-ai-models#gabriel' },
            { text: 'IDA Q Image 2', link: '/product/our-ai-models#ida-q-image-2' },
            { text: 'FOTOhub Music', link: '/product/our-ai-models#fotohub-music' },
          ],
        },
      ],
      '/recipes/': [
        {
          text: 'Media & Video Automation',
          items: [
            { text: 'Overview & Recipe Catalog', link: '/recipes/overview' },
            { text: 'Video to Viral Shorts', link: '/recipes/video-to-shorts' },
            { text: 'Automated UGC Video Ads', link: '/recipes/ugc-video-campaigns' },
            { text: 'Podcast to Viral Clips', link: '/recipes/podcast-to-clips' },
            { text: 'Multilingual Lip-Sync Dubbing', link: '/recipes/lip-sync-dubbing' },
            { text: 'Video Sound Design & Foley', link: '/recipes/video-sound-design' },
          ],
        },
        {
          text: 'Brand & Social Studio',
          items: [
            { text: 'Virtual Try-On Fashion Studio', link: '/recipes/virtual-tryon-fashion' },
            { text: 'Brand DNA & Virtual Influencers', link: '/recipes/brand-dna-virtual-influencers' },
            { text: 'Automated Social Publisher', link: '/recipes/social-auto-publisher' },
          ],
        },
        {
          text: 'E-Commerce & Enterprise',
          items: [
            { text: '2D Photo to AR 3D Assets', link: '/recipes/image-to-3d' },
            { text: 'E-Commerce Catalog Automation', link: '/recipes/ecommerce-catalog-automation' },
            { text: 'Document & Invoice Intelligence', link: '/recipes/document-intelligence-pipeline' },
          ],
        },
      ],
      '/compute/': [
        {
          text: 'Dedicated Cloud Compute (EC2)',
          items: [
            { text: 'Architecture & Catalog', link: '/compute/overview' },
            { text: 'GPU & CPU On-Demand Rental', link: '/compute/gpu-rental' },
            { text: 'Load Balancers & Auto Scaling', link: '/compute/load-balancing-autoscaling' },
            { text: 'Startup Scripts & Presets', link: '/compute/startup-scripts-presets' },
            { text: 'CLI & Infrastructure as Code', link: '/compute/cli-iac' },
            { text: 'Networking, Elastic IP & Route53', link: '/compute/networking-dns' },
            { text: 'Cost Optimization & Spot', link: '/compute/cost-optimization' },
            { text: 'Benchmarks & Platform Comparison', link: '/compute/benchmarks-comparison' },
          ],
        },
        {
          text: 'Storage & Data Pipelines',
          items: [
            { text: 'EBS Volumes & Snapshots', link: '/compute/volumes-storage' },
            { text: 'S3 Cloud Storage', link: '/api/storage' },
            { text: 'Output Destinations (BYOB)', link: '/api/destinations' },
            { text: 'Delivery to Your Bucket Guide', link: '/guides/bucket-delivery' },
          ],
        },
        {
          text: 'Production Guides & Blueprints',
          items: [
            { text: 'Real-World Use Cases & Blueprints', link: '/compute/use-cases' },
            { text: 'Self-Hosting LLMs (vLLM & Ollama)', link: '/compute/llm-inference' },
            { text: 'Headless ComfyUI & Render Farms', link: '/compute/comfyui-pipelines' },
            { text: 'LoRA & Model Fine-Tuning', link: '/compute/lora-finetuning' },
            { text: 'Production Runbook & Troubleshooting', link: '/compute/troubleshooting' },
          ],
        },
        {
          text: 'Agent Compute & Sandboxes',
          items: [
            { text: 'Firecracker MicroVMs Architecture', link: '/compute/agent-sandboxes' },
            { text: 'Practical Sandbox Recipes', link: '/compute/sandbox-recipes' },
            { text: 'Autonomous Agent Orchestration', link: '/compute/autonomous-agents' },
            { text: 'Scheduled Tasks & Recurring Cron', link: '/compute/cron-schedules' },
          ],
        },
      ],
      '/guides/': [
        {
          text: 'Getting Started',
          items: [
            { text: 'Quickstart', link: '/guides/quickstart' },
            { text: 'CLI Setup', link: '/guides/cli-setup' },
            { text: 'SDK Installation', link: '/guides/sdk-setup' },
          ],
        },
        {
          // One quickstart per modality, because the three things a developer
          // has to know up front -- which endpoint, sync or async, and what the
          // billing unit is -- differ per modality and nowhere else.
          text: 'Quickstarts by modality',
          items: [
            { text: 'Images', link: '/guides/quickstart-image' },
            { text: 'Video', link: '/guides/quickstart-video' },
            { text: 'Audio, Speech & Music', link: '/guides/quickstart-audio' },
            { text: '3D Models', link: '/guides/quickstart-3d' },
          ],
        },
        {
          text: 'Core Concepts',
          items: [
            { text: 'Architecture', link: '/guides/architecture' },
            { text: 'Pricing & Costs', link: '/guides/pricing' },
            { text: 'Token Billing', link: '/guides/token-billing' },
            { text: 'Best Practices', link: '/guides/best-practices' },
          ],
        },
        {
          text: 'Tutorials',
          items: [
            { text: 'Image Generation', link: '/guides/image-generation' },
            { text: 'Video Generation', link: '/guides/video-generation' },
            { text: 'Chat & Streaming', link: '/guides/chat-streaming' },
            { text: 'Buy Storage & Generate via API', link: '/guides/api-storage-and-generation' },
            { text: 'Delivery to Your Bucket', link: '/guides/bucket-delivery' },
            { text: 'Webhook Integration', link: '/guides/webhooks' },
            { text: 'Integrations Hub', link: '/guides/integrations-hub' },
            { text: 'Cost Optimization', link: '/guides/cost-optimization' },
            { text: 'Error Handling', link: '/guides/error-handling' },
            { text: 'Streaming', link: '/guides/streaming' },
            { text: 'Batch Processing', link: '/guides/batch-processing' },
            { text: 'MCP Integration', link: '/guides/mcp-integration' },
            { text: 'Edit Video with an Agent', link: '/guides/edit-video-with-an-agent' },
          ],
        },
        {
          text: 'Resources',
          items: [
            { text: 'Migration Guide', link: '/guides/migration' },
            { text: 'FOTOhub vs Others', link: '/guides/compare' },
          ],
        },
      ],
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/fotohubapp' },
      { icon: { svg: '<svg viewBox="0 0 27.23 27.23" xmlns="http://www.w3.org/2000/svg"><rect fill="currentColor" width="27.23" height="27.23" rx="2"/><polygon fill="var(--vp-c-bg)" points="5.8 21.75 13.66 21.75 13.66 9.98 17.59 9.98 17.59 21.75 21.51 21.75 21.51 5.8 5.8 5.8"/></svg>' }, link: 'https://www.npmjs.com/package/fotohub' },
      { icon: { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M9.585 11.692h4.328s2.432.039 2.432-2.35V5.391S16.714 3 11.936 3C7.362 3 7.647 4.983 7.647 4.983l.006 2.055h4.363v.617H7.14S4.5 7.33 4.5 11.869c0 4.541 2.316 4.381 2.316 4.381h1.384v-2.105s-.074-2.316 2.286-2.316l.003-.001h-.001l.001.001zm-.287-4.5a.783.783 0 110-1.566.783.783 0 010 1.566z" fill="currentColor"/><path d="M14.415 12.308h-4.328s-2.432-.039-2.432 2.35v3.951S7.286 21 12.064 21c4.574 0 4.289-1.983 4.289-1.983l-.006-2.055h-4.363v-.617h4.876S19.5 16.67 19.5 12.131c0-4.541-2.316-4.381-2.316-4.381h-1.384v2.105s.074 2.316-2.286 2.316l-.003.001h.001l-.001-.001zm.287 4.5a.783.783 0 110 1.566.783.783 0 010-1.566z" fill="currentColor"/></svg>' }, link: 'https://pypi.org/project/fotohub/' },
      { icon: 'linkedin', link: 'https://www.linkedin.com/company/fotohubapp/' },
      { icon: { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="M21.6 0H2.4A2.41 2.41 0 0 0 0 2.4v19.2A2.41 2.41 0 0 0 2.4 24h19.2a2.41 2.41 0 0 0 2.4-2.4V2.4A2.41 2.41 0 0 0 21.6 0zM7.045 14.465A2.11 2.11 0 0 0 9.84 13.42h1.66a3.69 3.69 0 1 1 0-1.75H9.84a2.11 2.11 0 1 0-2.795 2.795zm11.345.845a3.55 3.55 0 0 1-1.06.63 3.68 3.68 0 0 1-3.39-.38v.38h-1.51V5.37h1.5v4.11a3.74 3.74 0 0 1 1.8-.63H16a3.67 3.67 0 0 1 2.39 6.46zm-.223-2.766a2.104 2.104 0 1 1-4.207 0 2.104 2.104 0 0 1 4.207 0z"/></svg>' }, link: 'https://crunchbase.com/organization/fotohub' },
    ],

    search: {
      provider: 'local',
    },

    editLink: {
      pattern: 'https://github.com/fotohubapp/docs/edit/main/:path',
      text: 'Suggest changes',
    },

    footer: {
      copyright: '© 2026 FOTOhub. All rights reserved.',
    },
  },
})
