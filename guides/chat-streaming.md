# Guide: Chat & LLM Streaming

Use FOTOhub's OpenAI-compatible chat API to build conversational AI applications.

::: info Streaming is supported
`POST /v1/ai/chat/completions` with `stream: true` returns OpenAI-compatible `chat.completion.chunk` events, then a final usage chunk with `usage` and `cost_usd`, then `data: [DONE]`. The OpenAI SDKs read it directly when pointed at `https://apis.fotohub.app/v1/ai`. See [Chat / LLM](/api/chat-llm#streaming).

For `type`-keyed frames and tool-use events use `POST /v1/ai/agent/stream`, documented in the
[Streaming Guide](/guides/streaming). 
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
// cost_usd is returned by the API; the 1.10.0 types do not list it.
console.log(`Cost: $${(response as unknown as { cost_usd?: number }).cost_usd ?? 0}`);
```
:::

::: tip Billing block is authoritative
`billing.cost_usd` is authoritative — billing on chat endpoints is metered by token counts charged directly to your prepaid USD wallet.

`usage` holds the token counts the charge was computed from.
:::

---

## Real-time Responses

With the Python SDK, pass `stream=True` to `client.chat()` and print each `chunk.delta_content`.
The agent endpoint streams `type`-keyed frames instead:

```python
import json
import requests

resp = requests.post(
    "https://apis.fotohub.app/v1/ai/agent/stream",
    headers={"Authorization": "Bearer YOUR_API_KEY",
             "Content-Type": "application/json"},
    json={
        "model": "gpt-5.6-terra",
        "messages": [{"role": "user", "content": "Write a short poem about programming"}],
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

Use a chat model ID from the [chat models table](/api/chat-llm#chat-models), for example `gpt-5.6-terra` or `gpt-6-luna`. The live list with prices is `GET https://apis.fotohub.app/v1/models`. Retired IDs such as `claude-*` or `nova-*` return `400` with code `model_not_available`. `gpt-4o` is redirected to `gpt-5.4`.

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
| `model` | string | required | A [chat model](/api/chat-llm#chat-models) ID. |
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

- [Streaming Guide](/guides/streaming) — frames of the agent endpoint
- [Chat / LLM API Reference](/api/chat-llm)
- [SDK Setup](/guides/sdk-setup)
- [Token Billing Guide](/guides/token-billing)
