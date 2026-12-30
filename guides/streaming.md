# Streaming Guide

Receive chat answers as they are generated, using Server-Sent Events (SSE).

::: info Two ways to stream
- `POST /v1/ai/chat/completions` with `stream: true` returns OpenAI-style `chat.completion.chunk` events, then a final usage chunk, then `data: [DONE]`.
- `POST /v1/ai/agent/stream` returns `type`-keyed frames (`text_delta`, `tool_use`, `done`, `error`).

`/v1/ai/chat/claude` always returns a single complete response.
:::

---

## How Streaming Works

The key is checked before the stream opens, so a bad key or an empty wallet is a plain HTTP error.
After that the server sends `data:` lines; `data: [DONE]` ends the stream. Stop at `[DONE]`: do not
wait for any particular frame before it.

On `chat/completions`, text is in `choices[0].delta.content`, the last chunk before `[DONE]` carries
`usage`, `cost_usd` and `billing`, and an error arrives as a `{"error": ...}` frame.

On `agent/stream`:

| `type` | Payload |
|--------|---------|
| `text_delta` | `text` |
| `tool_use` | `id`, `name`, `input` (complete, never partial JSON) |
| `done` | `stop_reason`, `usage`, `billing`. It can be missing when the turn failed |
| `error` | `message` |

### Request body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `messages` | array | Yes | The conversation so far |
| `model` | string | No | A chat model id, for example `gpt-5.6-terra`. See [Chat and LLM](/api/chat-llm) |
| `temperature`, `max_tokens` | number | No | Sampling and length |
| `tools` | array | No | Tool definitions |
| `system` | string | No | System prompt (`agent/stream`) |

## Basic Streaming

::: code-group

```python [Python SDK]
from fotohub import FotoHub

client = FotoHub()  # reads FOTOHUB_API_KEY

stream = client.chat(
    [{"role": "user", "content": "Explain SSE in two sentences."}],
    model="gpt-5.6-terra",
    stream=True,
)
for chunk in stream:
    if chunk.delta_content:
        print(chunk.delta_content, end="", flush=True)
```

```typescript [TypeScript]
// npm "fotohub" 1.10.0 has no streaming method (chatStream() throws), so use fetch.
async function streamChat(prompt: string, onText: (t: string) => void, signal?: AbortSignal) {
  const res = await fetch("https://apis.fotohub.app/v1/ai/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-5.6-terra",
      messages: [{ role: "user", content: prompt }],
      stream: true,
    }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`${res.status} ${await res.text()}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") return;
      const frame = JSON.parse(data);
      if (frame.error) throw new Error(frame.error.message);
      const text = frame.choices?.[0]?.delta?.content;
      if (text) onText(text);
    }
  }
}

await streamChat("Explain SSE in two sentences.", (t) => process.stdout.write(t));
```

```bash [cURL]
curl -N -X POST https://apis.fotohub.app/v1/ai/chat/completions \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.6-terra", "messages": [{"role": "user", "content": "Explain SSE in two sentences."}], "stream": true}'
```

:::

## Streaming with Conversation History

The API keeps no conversation state: send the whole history on each turn.

```python
from fotohub import FotoHub

client = FotoHub()
history = [{"role": "system", "content": "You are concise."}]

while (question := input("> ")):
    history.append({"role": "user", "content": question})
    answer = ""
    for chunk in client.chat(history, model="gpt-5.6-terra", stream=True):
        if chunk.delta_content:
            answer += chunk.delta_content
            print(chunk.delta_content, end="", flush=True)
    print()
    history.append({"role": "assistant", "content": answer})
```

## Tool Use While Streaming

On `agent/stream` a `tool_use` frame arrives once the call is complete. The server does not run
tools: you run them and send the results in the next request. Each round is billed.

```python
import json
import os

import requests

resp = requests.post(
    "https://apis.fotohub.app/v1/ai/agent/stream",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    json={
        "model": "gpt-5.6-terra",
        "messages": [{"role": "user", "content": "What is the weather in Warsaw?"}],
        "tools": [{
            "name": "get_weather",
            "description": "Current weather for a city",
            "input_schema": {
                "type": "object",
                "properties": {"city": {"type": "string"}},
                "required": ["city"],
            },
        }],
    },
    stream=True,
    timeout=300,
)
resp.raise_for_status()

for line in resp.iter_lines(decode_unicode=True):
    if not line or not line.startswith("data: "):
        continue
    data = line[6:]
    if data == "[DONE]":
        break
    frame = json.loads(data)
    if frame["type"] == "text_delta":
        print(frame["text"], end="", flush=True)
    elif frame["type"] == "tool_use":
        print("run", frame["name"], frame["input"])
    elif frame["type"] == "error":
        raise RuntimeError(frame["message"])
```

The assistant turn and your `tool_result` blocks then go back as `messages`, in the same
content-block shape.

## React Streaming Component

Keep the key on your server: the browser calls your own route, which forwards to FOTOhub.

```typescript
// app/api/chat/route.ts
export async function POST(req: Request) {
  const { messages } = await req.json();
  const upstream = await fetch("https://apis.fotohub.app/v1/ai/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "gpt-5.6-terra", messages, stream: true }),
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "text/event-stream" },
  });
}
```

In the component, read `/api/chat` with the same loop as in [Basic Streaming](#basic-streaming) and
append each piece of text to state. Authenticate your own users and limit how often they can call
the route.

## Stream Cancellation

Pass an `AbortSignal` to `fetch` and call `controller.abort()`; in Python, `stream.close()`.
Cancelling stops your download. Do not assume it stops the charge: tokens already generated are
billed.

## Token-by-Token Rendering

Updating the DOM on every chunk is wasteful for long answers. Collect text in a buffer and flush it
once per animation frame.

```typescript
let pending = "";
let scheduled = false;

function push(text: string, render: (t: string) => void) {
  pending += text;
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    render(pending);
    pending = "";
    scheduled = false;
  });
}
```

## Error Handling in Streams

- A status other than `200` means the stream never started: handle it like any other [API error](/api/errors).
- A frame with `error` (or `type: "error"`) ends the turn; `[DONE]` follows.
- A connection that drops before `[DONE]` leaves a partial answer. Resending is a new, billed request.

## Performance Tips

- Set `max_tokens` to what you need.
- Trim old turns; the whole history is billed as input every time.
- Give your proxy a read timeout longer than the longest answer and turn off response buffering.

## Related

- [Chat and LLM](/api/chat-llm)
- [Error Handling](/guides/error-handling)
