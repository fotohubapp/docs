# Guide: Chat & LLM Streaming

Use FOTOhub's OpenAI-compatible chat API to build conversational AI applications.

::: info Streaming is supported
`POST /v1/ai/chat/completions` with `stream: true` returns OpenAI-compatible `chat.completion.chunk` events, then a final usage chunk with `usage` and `cost_usd`, then `data: [DONE]`. The OpenAI SDKs read it directly when pointed at `https://apis.fotohub.app/v1/ai`. See [Chat / LLM](/api/chat-llm#streaming).

For `type`-keyed frames and tool-use events use `POST /v1/ai/agent/stream`, documented in the
[Streaming Guide](/guides/streaming). The examples on this page use the non-streaming call.
:::

## Prerequisites

- API key from [fotohub.app/console](https://fotohub.app/console)
- Python: `pip install fotohub` — or TypeScript: `npm install fotohub`

---

## Basic Chat Completion

::: code-group
```python [Python]
from fotohub import FotoHub

client = FotoHub()

response = client.chat(
    model="gpt-5.6-terra",
    messages=[
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": "What is quantum computing in simple terms?"},
    ],
)

# chat() returns a plain dict, not an object -- index it.
print(response["choices"][0]["message"]["content"])
print(f"Cost: ${response.get('billing', {}).get('cost_usd', 0)}")
```
```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: process.env.FOTOHUB_API_KEY! });

const response = await client.chat({
  model: "gpt-5.6-terra",
  messages: [
    { role: "system", content: "You are a helpful assistant." },
    { role: "user", content: "What is quantum computing in simple terms?" },
  ],
});

console.log(response.choices[0].message.content);
console.log(`Cost: $${response.billing?.cost_usd ?? 0}`);
```
:::

::: tip Billing block is authoritative
`billing.cost_usd` is authoritative — billing on chat endpoints is metered by token counts charged directly to your prepaid USD wallet.

`usage` is also present in the response, but it is passed straight through from
the upstream provider and falls back to an empty object `{}` when the provider
omits it. Read it defensively (`response.get("usage", {}).get("total_tokens")`)
rather than assuming `total_tokens` exists. For guaranteed token counts use
`/v1/ai/chat/claude` (per-token billing) or `/v1/ai/agent/stream`.
:::

---

## Real-time Responses

For streaming output, use the agent endpoint. It is the only SSE route in the
API:

```python
import json
import requests

resp = requests.post(
    "https://apis.fotohub.app/v1/ai/agent/stream",
    headers={"Authorization": "Bearer fh_live_your_api_key",
             "Content-Type": "application/json"},
    json={
        "model": "gpt-5.6-terra",   # note: agent model IDs differ from chat IDs
        "messages": [{"role": "user", "content": "Write a haiku about programming"}],
    },
    stream=True,
)
resp.raise_for_status()

for line in resp.iter_lines():
    if not line:
        continue
    payload = line.decode("utf-8")
    if not payload.startswith("data: "):
        continue
    data = payload[6:]
    if data == "[DONE]":
        break
    frame = json.loads(data)
    if frame["type"] == "text_delta":
        print(frame["text"], end="", flush=True)
print()
```

Frame types, request parameters, cancellation semantics and error handling are
covered in the [Streaming Guide](/guides/streaming).

---

## Available Models

`/v1/ai/chat/completions` bills per token and accepts the five chat models below. Any other ID returns `400`
with the supported list, except `gpt-4o`, which is redirected and billed as `gpt-5.4`.

| Model | ID | Input / output $ per 1M tokens | Best for |
|-------|-----|:------------------------------:|----------|
| GPT-5.6 Sol | `gpt-5.6-sol` | 5.00 / 30.00 | Most capable |
| GPT-5.6 Terra | `gpt-5.6-terra` | 2.00 / 12.00 | Balanced quality and cost |
| GPT-5.6 Luna | `gpt-5.6-luna` | 0.20 / 1.20 | Fast, cheapest |
| GPT-5.4 | `gpt-5.4` | 2.50 / 15.00 | General use |
| GPT-5.4 mini | `gpt-5.4-mini` | 0.75 / 4.50 | Light general use |

Claude and Nova model IDs are no longer available and return `400` with code `model_not_available`.
The token-based endpoint (`/v1/ai/chat/claude`) and the agent endpoints accept the same IDs. See the full
[Chat / LLM API reference](/api/chat-llm) for billing details.

---

## Multi-turn Conversation

The endpoint is stateless — pass the full history on every call:

```python
messages = [
    {"role": "system", "content": "You are a Python tutor."},
]

# Turn 1
messages.append({"role": "user", "content": "What is a decorator?"})
response = client.chat(model="gpt-5.6-terra", messages=messages)
reply = response["choices"][0]["message"]["content"]
messages.append({"role": "assistant", "content": reply})

# Turn 2
messages.append({"role": "user", "content": "Show me an example"})
response = client.chat(model="gpt-5.6-terra", messages=messages)
print(response["choices"][0]["message"]["content"])
```

---

## Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `model` | string | required | One of the five IDs above. |
| `messages` | array | required | Conversation history. Empty returns `400`. |
| `max_tokens` | int | — | Maximum tokens to generate. |
| `stream` | bool | `false` | `true` returns an SSE stream. |
| `tools` / `tool_choice` | array / string | — | Function calling. |

---

## Streaming in a Web App (Next.js)

Proxy the agent endpoint and forward its frames. Your API key stays server-side:

```typescript
// app/api/chat/route.ts
export async function POST(req: Request) {
  const { messages } = await req.json();

  const upstream = await fetch("https://apis.fotohub.app/v1/ai/agent/stream", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "gpt-5.6-terra", messages }),
  });

  // Auth and validation failures happen before the stream opens, so surface
  // them as real status codes instead of an empty 200 stream.
  if (!upstream.ok) {
    return new Response(await upstream.text(), { status: upstream.status });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const readable = new ReadableStream({
    async start(controller) {
      const reader = upstream.body!.getReader();
      let buffer = "";
      try {
        outer: while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          // Split on the SSE record separator: one read() can end mid-frame.
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const raw of frames) {
            if (!raw.startsWith("data: ")) continue;
            const data = raw.slice(6).trim();
            if (data === "[DONE]") break outer;

            const frame = JSON.parse(data);
            if (frame.type === "text_delta") {
              controller.enqueue(encoder.encode(frame.text));
            } else if (frame.type === "error") {
              controller.enqueue(encoder.encode(`\n[error: ${frame.message}]`));
              break outer;
            }
          }
        }
      } finally {
        controller.close();
        reader.releaseLock();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
```

---

## Related

- [Streaming Guide](/guides/streaming) — the real SSE endpoint
- [Chat / LLM API Reference](/api/chat-llm)
- [SDK Setup](/guides/sdk-setup)
- [Token Billing Guide](/guides/token-billing)
