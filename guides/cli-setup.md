# Guide: CLI Setup & Usage

`fotohubapp-cli` puts generation, chat, models, billing, storage listings, workflows and MCP
servers in your terminal. This page describes version 2.3.0 from npm.

## Installation

### Node.js CLI (recommended)

```bash
npm install -g fotohubapp-cli
fotohub --version
# 2.3.0
```

Requires Node.js 20 or newer. The command is `fotohub`.

### Python SDK (for scripting)

```bash
pip install fotohub
```

See [SDK Setup](/guides/sdk-setup).

## What it costs

Every generation is paid from the prepaid USD wallet. The CLI has no price command; prices are
public:

```bash
curl -s https://apis.fotohub.app/v1/pricing
```

## Authentication

```bash
fotohub auth login                 # opens the browser
fotohub auth login --manual        # paste a key
fotohub auth whoami
fotohub auth logout
export FOTOHUB_API_KEY=fh_live_your_api_key   # for CI
```

The key is taken from `--api-key`, then `FOTOHUB_API_KEY`, then the operating system keychain (or an
encrypted file in `~/.fotohub` where there is no keychain).

### API Key Management

```bash
fotohub auth keys list
fotohub auth keys create --name ci --scopes images,chat
```

Creating a key needs a signed-in session; with only an API key the API answers `401`. Create keys in
the [console](https://fotohub.app/console) if `create` is refused.

## Chat with LLMs

Always pass `--model`: the default in 2.3.0 is a model the API no longer serves.

```bash
fotohub chat send "Summarise SSE in one line" --model gpt-5.6-terra
fotohub chat send "Hello" -m gpt-5.6-terra -s "You are concise" --no-stream
fotohub chat interactive --model gpt-5.6-terra
```

## Interactive Mode

Running `fotohub` with no arguments opens a terminal agent. In 2.3.0 it offers only models the API
no longer serves, so its requests are refused. Use `fotohub chat` or the commands on this page.

## Generate

`fotohub generate` can be shortened to `fotohub gen`.

### Images

```bash
fotohub gen image "a lighthouse at dusk" -m seedream-5-0-260128
fotohub gen image "product photo of a mug" --aspect-ratio 1:1 -n 2 -o mug.png
```

Options: `-m`, `-W`, `-H`, `-n`, `--aspect-ratio`, `--negative-prompt`, `--seed`, `-o`.

### Video

```bash
fotohub gen video "a paper boat on a pond" -m seedance-2-0-mini -d 5 --no-wait
fotohub gen video "slow zoom" -m seedance-2-0-mini --image https://example.com/photo.jpg --no-wait
```

The CLI waits at most 6 minutes and has no command to check a job later. For longer renders use
`--no-wait` and poll `GET /v1/ai/generate/video/{job_id}`.

### 3D Models

```bash
fotohub gen 3d --mode text-to-3d -m fh-text-3d -p "a low-poly chair" --no-wait
fotohub gen 3d --mode image-to-3d -m fh-lite-3d -f chair.png --no-wait
```

Use `--no-wait`: without it, 2.3.0 fails after the request for these models. The answer of these two
models already holds the file URL.

### Music

```bash
fotohub gen music "calm acoustic, no vocals" -m fotohub-music -d 30 -o bed.mp3
```

### Speech (TTS)

```bash
fotohub gen speech "Welcome to our shop." -l en -o welcome.mp3
```

`--voice` has no effect in 2.3.0; the default voice is used. To choose a voice, call
`POST /v1/ai/generate/speech` with `voice_id`.

## Models

```bash
fotohub models list
fotohub models list --category image
fotohub models info seedream-5-0-260128
```

## Cloud Storage

```bash
fotohub storage list
fotohub storage ls <bucket-id>
```

`storage upload` and `storage download` in 2.3.0 expect response fields the API does not send, so
they fail. Use presigned URLs from the [Storage API](/api/storage) instead.

## Billing & Usage

```bash
fotohub billing balance --json
fotohub billing usage
fotohub billing history --json
```

Use `--json`: the plain output of 2.3.0 labels amounts as credits, and plain `history` shows no rows.
Amounts are USD.

## Workflows

```bash
fotohub workflow list
fotohub workflow run <workflow-id> --input '{"prompt": "hello"}'
fotohub workflow status <execution-id>
```

## System Status

```bash
fotohub status
```

## Configuration

```bash
fotohub config list
fotohub config set defaultModel seedream-5-0-260128
fotohub config get defaultModel
```

The keys are `apiKey`, `defaultModel` and `baseUrl`. `defaultModel` applies to image generation.

## JSON Output (Scripting)

Every command accepts `--json`.

```bash
fotohub gen image "a red apple" -m seedream-5-0-260128 --json | jq '.images[0]'
fotohub models list --json
fotohub billing balance --json | jq '.wallet.balance_usd'
```

## Batch Operations

```bash
while read -r prompt; do
  fotohub gen image "$prompt" -m seedream-5-0-260128 --json >> results.jsonl || break
done < prompts.txt
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `FOTOHUB_API_KEY` | API key |
| `FOTOHUB_BASE_URL` | API address (default `https://apis.fotohub.app`) |
| `FOTOHUB_CRED_PASSPHRASE` | Passphrase for the encrypted credential file |
| `NO_COLOR` | Disable colours |

## Global Options

`--api-key <key>`, `--json`, `--no-color`, `--base-url <url>`, `--verbose`

## Shell Completions

```bash
fotohub completion bash
```

## MCP Servers

### Connect to the FOTOhub MCP Server

```bash
fotohub mcp connect
```

### Add an External MCP Server

```bash
fotohub mcp add search --url https://mcp.example.com/ --token YOUR_TOKEN
fotohub mcp add files --command npx --args "-y @modelcontextprotocol/server-filesystem /tmp"
```

### Manage Servers

```bash
fotohub mcp list
fotohub mcp tools search
fotohub mcp remove search
```

### Expose the CLI as an MCP Server

```bash
fotohub mcp serve
```

## CI/CD Integration

### GitHub Actions Example

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 20
- run: npm install -g fotohubapp-cli@2.3.0
- run: fotohub gen image "release banner" -m seedream-5-0-260128 --json > banner.json
  env:
    FOTOHUB_API_KEY: ${{ secrets.FOTOHUB_API_KEY }}
```

## Troubleshooting

### "No API key found"

Run `fotohub auth login --manual` or set `FOTOHUB_API_KEY`.

### "Permission denied" on global install

Use a Node version manager, or run `npx fotohubapp-cli@2.3.0`.

### Debug mode

Add `--verbose`. A failed command exits with a non-zero code.

## Not in this version

Image editing, video post-processing, Shorts, Story, UGC and webhook commands are not in 2.3.0. Use
the API: [Image Editing](/api/image-editing), [Video Editing](/api/video-editing),
[Webhooks](/guides/webhooks).

## Related

- [API Reference](/api/getting-started)
- [Source](https://github.com/fotohubapp/cli)
