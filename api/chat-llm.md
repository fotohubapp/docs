# Chat / LLM

FOTOhub provides two chat completion endpoints, both serving the same chat models.
The **OpenAI-compatible** endpoint follows the standard OpenAI chat completions format, making it a drop-in replacement for existing integrations.
The **token-based** endpoint takes a simpler request body and returns a per-token cost breakdown.

Both endpoints support multi-turn conversations, system prompts, and return detailed billing information in every response. Streaming via Server-Sent Events and tool calling are available on the OpenAI-compatible endpoint.

::: info OpenAI SDK Compatible
The `/v1/ai/chat/completions` endpoint is fully compatible with the OpenAI Python and TypeScript SDKs. Simply change the base URL to `https://apis.fotohub.app/v1/ai` and use your FOTOhub API key. The SDK appends `/chat/completions` itself, so there is no separate request to the bare base URL. See the [OpenAI Compatibility](#openai-sdk-compatibility) section below for drop-in usage examples.
:::

---

## Chat models

| Model | ID | Input ($/1M tokens) | Output ($/1M tokens) | Best for |
|-------|-----|:-------------------:|:--------------------:|----------|
| GPT-6.2 Sol | `gpt-6.2-sol` | $2.00 | $10.00 | Best quality: writing, reasoning, analysis, tool use |
| GPT-6.1 Terra | `gpt-6.1-terra` | $1.00 | $5.00 | Strong quality at a low price |
| GPT-6 Luna | `gpt-6-luna` | $0.10 | $0.50 | Fastest and cheapest: bulk tasks, classification, translation |
| GPT-6.2 Astra | `gpt-6.2-astra` | $8.00 | $40.00 | Maximum capability for the hardest tasks |
| GPT-5.6 Sol | `gpt-5.6-sol` | $5.00 | $30.00 | Most capable: hard reasoning, code, analysis |
| GPT-5.6 Terra | `gpt-5.6-terra` | $2.00 | $12.00 | Balanced quality and cost (default on the token-based endpoint) |
| GPT-5.6 Luna | `gpt-5.6-luna` | $0.20 | $1.20 | Fast and cheapest: bulk tasks, classification |
| GPT-5.4 | `gpt-5.4` | $2.50 | $15.00 | General use |
| GPT-5.4 mini | `gpt-5.4-mini` | $0.75 | $4.50 | Light general use |

`GET /v1/models` is the source of truth for IDs and prices. Chat models have `category: "chat"` and
`pricing_type: "tokens"`; the list endpoint quotes prices per 1K tokens.

Billing is per token, from real input and output token counts. The charge comes back on every response in
`cost_usd`, with the per-leg detail in `billing.legs` (`tokens_in`, `tokens_out`).

::: warning Removed models
Claude and Nova models, and every other chat model that is not in the table above, are no longer available.
A request with any other model ID, for example `claude-*` or `nova-*`, returns `400` with code
`model_not_available` and the list of available models:

```json
{
  "error": {
    "message": "Model 'gpt-5.6-terra' is no longer available. Available chat models: gpt-5.6-sol, gpt-5.6-terra, gpt-5.6-luna, gpt-5.4, gpt-5.4-mini.",
    "type": "invalid_request_error",
    "param": "model",
    "code": "model_not_available"
  }
}
```
:::

::: info `gpt-4o` is redirected
`gpt-4o` is no longer listed, but requests that still send it keep working. They are served and billed as
`gpt-5.4`. The response `model` is `gpt-5.4`, and the metadata fields `served_model`, `requested_model` and
`model_switch` tell you a redirect happened:

```json
{
  "model": "gpt-5.4",
  "served_model": "gpt-5.4",
  "requested_model": "gpt-4o",
  "model_switch": { "from": "gpt-4o", "to": "gpt-5.4" }
}
```

Switch your code to an explicit model ID so the bill matches what you expect.
:::

---

## OpenAI-Compatible Chat Completions

```
POST /v1/ai/chat/completions
```

**Auth:** API Key (Bearer token) | **Billing:** per token

Standard chat completions endpoint compatible with OpenAI SDKs. Supports streaming and tool calling.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `model` | string | **Yes** | One of the [chat models](#chat-models). Send an explicit ID. |
| `messages` | array | **Yes** | Array of message objects. Each message has a `role` (system, user, or assistant) and `content` (string or array for vision). |
| `max_tokens` | integer | No | Maximum tokens to generate. |
| `stream` | boolean | No | `true` returns an SSE stream of `chat.completion.chunk` objects. See [Streaming](#streaming). |
| `tools` | array | No | OpenAI-format function definitions. See [Tool calling](#tool-calling). |
| `tool_choice` | string or object | No | `auto`, `required`, `none` or a specific function. |

### Response

```json
{
  "id": "chatcmpl-fh-gpt-5.6-luna",
  "object": "chat.completion",
  "model": "gpt-5.6-luna",
  "cost_usd": 0.000008,
  "currency": "USD",
  "billing": {
    "cost_usd": 0.000008,
    "balance_usd": 47.78,
    "currency": "USD",
    "method": "wallet",
    "legs": [
      { "leg": "tokens_in", "unit": "per_1m_tokens", "quantity": 8, "rate_usd": 0.2, "amount_usd": 0.000002 },
      { "leg": "tokens_out", "unit": "per_1m_tokens", "quantity": 5, "rate_usd": 1.2, "amount_usd": 0.000006 }
    ],
    "basis": "tokens"
  },
  "choices": [
    {
      "index": 0,
      "message": { "role": "assistant", "content": "Hi!" },
      "finish_reason": "stop"
    }
  ],
  "usage": { "prompt_tokens": 8, "completion_tokens": 5, "total_tokens": 13 }
}
```

### Tool calling

Pass `tools` and, optionally, `tool_choice`. When the model decides to call a function, the response carries
`message.tool_calls` and `finish_reason: "tool_calls"`. You run the function and send the result back as a
`tool` message in the next request.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/chat/completions" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.6-luna",
    "messages": [{"role": "user", "content": "What is the weather in Paris?"}],
    "tools": [{
      "type": "function",
      "function": {
        "name": "get_weather",
        "description": "Get the current weather for a city",
        "parameters": {
          "type": "object",
          "properties": { "city": { "type": "string" } },
          "required": ["city"]
        }
      }
    }],
    "tool_choice": "required"
  }'
```

```json
{
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": null,
        "tool_calls": [
          {
            "id": "call_S9yM4gYeh2vAapNjg9dAHIST",
            "type": "function",
            "function": { "name": "get_weather", "arguments": "{\"city\":\"Paris\"}" }
          }
        ]
      },
      "finish_reason": "tool_calls"
    }
  ]
}
```

---

## Token-based chat

```
POST /v1/ai/chat/claude
```

**Auth:** API Key (Bearer token) | **Billing:** token-based (per-token pricing)

Takes the same [chat models](#chat-models) with a simpler request body, and prices natively in USD with per-token cost breakdowns.

### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `model` | string | No | `gpt-5.6-terra` | One of the [chat models](#chat-models). Any other ID returns `400` with `model_not_available`. |
| `messages` | array | **Yes** | -- | Array of message objects with `role` (user or assistant) and `content` (string or array for vision). The system prompt is passed via the separate `system` parameter, not as a message. |
| `max_tokens` | integer | No | `4096` | Maximum tokens to generate. |
| `system` | string | No | -- | System prompt that defines the assistant's behavior and persona. Passed separately from messages. |

::: info Streaming
This endpoint returns a single complete response. For token-by-token streaming use
`POST /v1/ai/chat/completions` with `stream: true`, or [`POST /v1/ai/agent/stream`](#post-v1-ai-agent-stream).
:::

Billing is the per-1M-token USD rate from the [chat models](#chat-models) table, applied to your actual input and
output token counts. The amount charged is returned as `cost_usd`, and `billing.legs` shows the split.

### Response

```json
{
  "id": "chatcmpl-fh-gpt-5.6-terra",
  "object": "chat.completion",
  "model": "gpt-5.6-terra",
  "cost_usd": 0.000134,
  "currency": "USD",
  "billing": {
    "cost_usd": 0.000134,
    "method": "wallet",
    "legs": [
      { "leg": "tokens_in", "unit": "per_1m_tokens", "quantity": 7, "rate_usd": 2.0, "amount_usd": 0.000014 },
      { "leg": "tokens_out", "unit": "per_1m_tokens", "quantity": 10, "rate_usd": 12.0, "amount_usd": 0.00012 }
    ]
  },
  "choices": [
    {
      "index": 0,
      "message": { "role": "assistant", "content": "Hi! How can I help?" },
      "finish_reason": "stop"
    }
  ],
  "usage": { "prompt_tokens": 7, "completion_tokens": 10, "total_tokens": 17 }
}
```

---

## Streaming

### Streaming chat completions

Set `stream: true` on `POST /v1/ai/chat/completions`. The response is a Server-Sent Events stream in the
OpenAI `chat.completion.chunk` format. The last content chunk is followed by a usage chunk (empty `choices`,
with `usage`, `billing` and `cost_usd`), then `data: [DONE]`.

```bash
curl -N -X POST "https://apis.fotohub.app/v1/ai/chat/completions" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.6-luna", "stream": true, "messages": [{"role": "user", "content": "Hi"}]}'
```

```
data: {"object":"chat.completion.chunk","model":"gpt-5.6-luna","choices":[{"index":0,"delta":{"content":"Hi"},"finish_reason":null}]}

data: {"object":"chat.completion.chunk","model":"gpt-5.6-luna","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}

data: {"object":"chat.completion.chunk","model":"gpt-5.6-luna","choices":[],"usage":{"prompt_tokens":7,"completion_tokens":12,"total_tokens":19},"cost_usd":0.000015,"currency":"USD"}

data: [DONE]
```

The OpenAI SDKs consume this stream directly with `stream=True` / `stream: true`.

### POST /v1/ai/agent/stream

The streaming twin of `POST /v1/ai/agent`. Same request contract, same billing,
same single-turn semantics, so the caller still drives each round of tool use. The
difference is that the assistant turn arrives as SSE frames instead of one JSON
body, so a CLI can render text as it is produced.

**Models:** any of the [chat models](#chat-models). The default is `gpt-5.6-terra`. An unlisted ID returns `400`.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `messages` | array | One of `messages` or `task` | Conversation so far. |
| `task` | string | One of `messages` or `task` | A single prompt string, as a shortcut for one user message. |
| `model` | string | No | One of the chat models. Default `gpt-5.6-terra`. |
| `tools` | array | No | Tool definitions. Must be a list if present, else `400`. |

Authentication is checked **before** the stream opens, so an invalid key is a
plain `401` rather than an error frame you have to parse.

### Frame Format

Each frame is `data: ` followed by one JSON object, separated by two newlines.
The stream terminates with `data: [DONE]`. Note this is **not** the OpenAI chunk
format — frames are discriminated by a `type` field, not by `choices[].delta`.

| `type` | Payload |
|--------|---------|
| `text_delta` | `text` — the next fragment of assistant text |
| `tool_use` | `id`, `name`, `input` — emitted once the tool call is fully accumulated, never partially |
| `done` | `stop_reason`, `usage`, `billing` — always the last frame before `[DONE]` |
| `error` | `message` — terminal; `[DONE]` still follows |

```
data: {"type":"text_delta","text":"Let me check"}

data: {"type":"text_delta","text":" the weather."}

data: {"type":"tool_use","id":"toolu_01A","name":"get_weather","input":{"city":"Warsaw"}}

data: {"type":"done","stop_reason":"tool_use","usage":{"input_tokens":150,"output_tokens":48,"total_tokens":198},"billing":{"cost_usd":0.000134,"currency":"USD","method":"wallet"},"cost_usd":0.000134}

data: [DONE]
```

::: warning Disconnecting early does not avoid the charge
Billing runs exactly once, on completion, from the accumulated token usage. If
your client disconnects mid-stream the turn is still billed for what the model
produced — those tokens were generated and charged upstream either way. This is
the same behaviour as the blocking route.
:::

### Streaming Example -- SSE Parsing

::: code-group

```python [Python]
import requests
import json

url = "https://apis.fotohub.app/v1/ai/agent/stream"
headers = {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json"
}
payload = {
    "model": "gpt-5.6-terra",
    "messages": [{"role": "user", "content": "Explain quantum computing"}],
}

response = requests.post(url, json=payload, headers=headers, stream=True)

full_content = ""
for line in response.iter_lines():
    if not line:
        continue
    line = line.decode("utf-8")
    if not line.startswith("data: "):
        continue
    data = line[6:]  # Remove "data: " prefix
    if data == "[DONE]":
        break

    frame = json.loads(data)
    if frame["type"] == "text_delta":
        full_content += frame["text"]
        print(frame["text"], end="", flush=True)
    elif frame["type"] == "tool_use":
        print(f"\n[tool] {frame['name']}({frame['input']})")
    elif frame["type"] == "done":
        print(f"\nstop_reason={frame['stop_reason']} "
              f"cost=${frame['billing']['cost_usd']} "
              f"usd={frame['billing']['cost_usd']}")
    elif frame["type"] == "error":
        raise RuntimeError(frame["message"])
```

```typescript [TypeScript]
const response = await fetch("https://apis.fotohub.app/v1/ai/agent/stream", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "gpt-5.6-terra",
    messages: [{ role: "user", content: "Explain quantum computing" }],
  }),
});

const reader = response.body!.getReader();
const decoder = new TextDecoder();
let fullContent = "";
// Frames are split by a blank line, and a single read() can end mid-frame --
// buffer until a separator is seen rather than parsing each chunk directly.
let buffer = "";

outer: while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  buffer += decoder.decode(value, { stream: true });
  const frames = buffer.split("\n\n");
  buffer = frames.pop() ?? "";

  for (const raw of frames) {
    if (!raw.startsWith("data: ")) continue;
    const data = raw.slice(6).trim();
    if (data === "[DONE]") break outer;

    const frame = JSON.parse(data);
    if (frame.type === "text_delta") {
      fullContent += frame.text;
      process.stdout.write(frame.text);
    } else if (frame.type === "tool_use") {
      console.log(`\n[tool] ${frame.name}`, frame.input);
    } else if (frame.type === "done") {
      console.log(`\nstop_reason=${frame.stop_reason}`, frame.billing);
    } else if (frame.type === "error") {
      throw new Error(frame.message);
    }
  }
}
```

```go [Go]
package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
)

func main() {
	payload := map[string]interface{}{
		"model":    "gpt-5.6-terra",
		"messages": []map[string]string{{"role": "user", "content": "Explain quantum computing"}},
	}
	body, _ := json.Marshal(payload)

	req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/agent/stream", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer fh_live_your_api_key")
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()

	scanner := bufio.NewScanner(resp.Body)
	var fullContent string

	for scanner.Scan() {
		line := scanner.Text()
		if !strings.HasPrefix(line, "data: ") {
			continue
		}
		data := strings.TrimPrefix(line, "data: ")
		if data == "[DONE]" {
			break
		}

		var frame map[string]interface{}
		if err := json.Unmarshal([]byte(data), &frame); err != nil {
			continue
		}

		switch frame["type"] {
		case "text_delta":
			text, _ := frame["text"].(string)
			fullContent += text
			fmt.Print(text)
		case "tool_use":
			fmt.Printf("\n[tool] %v %v\n", frame["name"], frame["input"])
		case "done":
			fmt.Printf("\nstop_reason=%v billing=%v\n", frame["stop_reason"], frame["billing"])
		case "error":
			panic(frame["message"])
		}
	}
	fmt.Println()
	fmt.Printf("Total: %s\n", fullContent)
}
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/agent/stream" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -N \
  -d '{
    "model": "gpt-5.6-terra",
    "messages": [
      {"role": "user", "content": "Explain quantum computing"}
    ]
  }'
```

:::

---

## Token Counting & Billing

Tokens are the fundamental unit of text processing for LLMs. A token is approximately 4 characters or 0.75 words in English. Both input (prompt) and output (completion) tokens are counted toward billing.

### Token-Based USD Wallet Billing

- Per-token pricing in USD (input and output rated separately at 1:1 provider cost)
- Billed directly from your prepaid USD wallet balance
- Billed **after** the completion, from the token counts the model reports, because they are not knowable before the call
- A pre-flight check validates that your wallet has available funds before dispatching to the provider
- Nothing is charged if the provider errors, so there is no refund to wait for
- Exact cost and remaining balance are returned in the `billing` object

::: tip Estimating Costs
A typical conversational exchange (100-word prompt, 200-word response) uses approximately 75 input tokens + 150 output tokens = 225 total tokens. On `gpt-5.6-luna` that costs about $0.000195; on `gpt-5.6-terra` about $0.00195.
:::

---

## Code Examples

### Basic Chat Completion

::: code-group

```python [Python]
import requests

url = "https://apis.fotohub.app/v1/ai/chat/completions"
headers = {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json"
}

response = requests.post(url, json={
    "model": "gpt-5.6-luna",
    "messages": [
        {"role": "user", "content": "What is the capital of France?"}
    ],
    "temperature": 0.3,
    "max_tokens": 256
}, headers=headers)

data = response.json()
print(data["choices"][0]["message"]["content"])
print(f"Tokens used: {data['usage']['total_tokens']}")
print(f"Cost (USD): {data['cost_usd']}")
```

```typescript [TypeScript]
const response = await fetch("https://apis.fotohub.app/v1/ai/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "gpt-5.6-luna",
    messages: [
      { role: "user", content: "What is the capital of France?" }
    ],
    temperature: 0.3,
    max_tokens: 256,
  }),
});

const data = await response.json();
console.log(data.choices[0].message.content);
console.log(`Tokens used: ${data.usage.total_tokens}`);
console.log(`Cost (USD): ${data.cost_usd}`);
```

```go [Go]
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

func main() {
	payload := map[string]interface{}{
		"model":       "gpt-5.6-luna",
		"messages":    []map[string]string{{"role": "user", "content": "What is the capital of France?"}},
		"temperature": 0.3,
		"max_tokens":  256,
	}
	body, _ := json.Marshal(payload)

	req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/chat/completions", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer fh_live_your_api_key")
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	var data map[string]interface{}
	json.Unmarshal(respBody, &data)

	choices := data["choices"].([]interface{})
	message := choices[0].(map[string]interface{})["message"].(map[string]interface{})
	fmt.Println(message["content"])

	usage := data["usage"].(map[string]interface{})
	fmt.Printf("Tokens used: %.0f\n", usage["total_tokens"])
	if b, ok := data["billing"].(map[string]interface{}); ok {
		fmt.Printf("Cost: $%.6f\n", b["cost_usd"])
	}
}
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/chat/completions" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.6-luna",
    "messages": [
      {"role": "user", "content": "What is the capital of France?"}
    ],
    "temperature": 0.3,
    "max_tokens": 256
  }'
```

:::

### Multi-Turn Conversation

Build multi-turn conversations by including the full message history in each request. The model uses previous messages as context to maintain coherent dialogue.

::: code-group

```python [Python]
import requests

url = "https://apis.fotohub.app/v1/ai/chat/completions"
headers = {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json"
}

# Build conversation history
messages = [
    {"role": "system", "content": "You are a helpful coding assistant. Be concise."},
    {"role": "user", "content": "How do I read a file in Python?"},
    {"role": "assistant", "content": "Use open() with a context manager:\n\nwith open('file.txt', 'r') as f:\n    content = f.read()"},
    {"role": "user", "content": "What about reading it line by line?"}
]

response = requests.post(url, json={
    "model": "gpt-5.6-terra",
    "messages": messages,
    "temperature": 0.5,
    "max_tokens": 512
}, headers=headers)

data = response.json()
print(data["choices"][0]["message"]["content"])

# Append assistant response for next turn
messages.append(data["choices"][0]["message"])

# Continue the conversation
messages.append({"role": "user", "content": "Now show me how to write to a file"})
response = requests.post(url, json={
    "model": "gpt-5.6-terra",
    "messages": messages,
    "temperature": 0.5,
    "max_tokens": 512
}, headers=headers)

data = response.json()
print(data["choices"][0]["message"]["content"])
```

```typescript [TypeScript]
interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

const url = "https://apis.fotohub.app/v1/ai/chat/completions";
const headers = {
  "Authorization": "Bearer fh_live_your_api_key",
  "Content-Type": "application/json",
};

const messages: Message[] = [
  { role: "system", content: "You are a helpful coding assistant. Be concise." },
  { role: "user", content: "How do I read a file in Python?" },
  { role: "assistant", content: "Use open() with a context manager:\n\nwith open('file.txt', 'r') as f:\n    content = f.read()" },
  { role: "user", content: "What about reading it line by line?" },
];

let response = await fetch(url, {
  method: "POST",
  headers,
  body: JSON.stringify({
    model: "gpt-5.6-terra",
    messages,
    temperature: 0.5,
    max_tokens: 512,
  }),
});

let data = await response.json();
console.log(data.choices[0].message.content);

// Append for next turn
messages.push(data.choices[0].message);
messages.push({ role: "user", content: "Now show me how to write to a file" });

response = await fetch(url, {
  method: "POST",
  headers,
  body: JSON.stringify({
    model: "gpt-5.6-terra",
    messages,
    temperature: 0.5,
    max_tokens: 512,
  }),
});

data = await response.json();
console.log(data.choices[0].message.content);
```

```go [Go]
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type ChatRequest struct {
	Model       string    `json:"model"`
	Messages    []Message `json:"messages"`
	Temperature float64   `json:"temperature"`
	MaxTokens   int       `json:"max_tokens"`
}

func chat(messages []Message) (string, error) {
	payload := ChatRequest{
		Model:       "gpt-5.6-terra",
		Messages:    messages,
		Temperature: 0.5,
		MaxTokens:   512,
	}
	body, _ := json.Marshal(payload)

	req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/chat/completions", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer fh_live_your_api_key")
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	var data map[string]interface{}
	json.Unmarshal(respBody, &data)

	choices := data["choices"].([]interface{})
	message := choices[0].(map[string]interface{})["message"].(map[string]interface{})
	return message["content"].(string), nil
}

func main() {
	messages := []Message{
		{Role: "system", Content: "You are a helpful coding assistant. Be concise."},
		{Role: "user", Content: "How do I read a file in Python?"},
		{Role: "assistant", Content: "Use open() with a context manager:\n\nwith open('file.txt', 'r') as f:\n    content = f.read()"},
		{Role: "user", Content: "What about reading it line by line?"},
	}

	reply, _ := chat(messages)
	fmt.Println(reply)

	// Continue conversation
	messages = append(messages, Message{Role: "assistant", Content: reply})
	messages = append(messages, Message{Role: "user", Content: "Now show me how to write to a file"})

	reply, _ = chat(messages)
	fmt.Println(reply)
}
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/chat/completions" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.6-terra",
    "messages": [
      {"role": "system", "content": "You are a helpful coding assistant."},
      {"role": "user", "content": "How do I read a file in Python?"},
      {"role": "assistant", "content": "Use open() with a context manager."},
      {"role": "user", "content": "What about reading it line by line?"}
    ],
    "temperature": 0.5,
    "max_tokens": 512
  }'
```

:::

### Token-based chat with a system prompt

Use the premium endpoint for token-based billing with precise cost control. The `system` parameter is passed separately from messages.

::: code-group

```python [Python]
import requests

url = "https://apis.fotohub.app/v1/ai/chat/claude"
headers = {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json"
}

response = requests.post(url, json={
    "model": "gpt-5.6-terra",
    "system": """You are a senior software architect. Provide detailed,
production-ready advice. Include code examples when relevant.
Consider scalability, maintainability, and security in all recommendations.""",
    "messages": [
        {"role": "user", "content": "Design a rate limiting system for a REST API that handles 10K req/s"}
    ],
    "temperature": 0.4,
    "max_tokens": 4096
}, headers=headers)

data = response.json()
content = data["choices"][0]["message"]["content"]
billing = data["billing"]

print(content)
print(f"\n--- Billing ---")
print(f"Method: {billing['method']}")
print(f"Input tokens: {billing['cost_breakdown']['input_tokens']}")
print(f"Output tokens: {billing['cost_breakdown']['output_tokens']}")
print(f"Token cost: {billing['cost_breakdown']['cost_usd']} USD")
print(f"Wallet charge: {billing['cost_usd']} USD")
```

```typescript [TypeScript]
const response = await fetch("https://apis.fotohub.app/v1/ai/chat/claude", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "gpt-5.6-terra",
    system: `You are a senior software architect. Provide detailed,
production-ready advice. Include code examples when relevant.
Consider scalability, maintainability, and security.`,
    messages: [
      { role: "user", content: "Design a rate limiting system for a REST API that handles 10K req/s" }
    ],
    temperature: 0.4,
    max_tokens: 4096,
  }),
});

const data = await response.json();
const content = data.choices[0].message.content;
const billing = data.billing;

console.log(content);
console.log("\n--- Billing ---");
console.log(`Method: ${billing.method}`);
console.log(`Input tokens: ${billing.cost_breakdown.input_tokens}`);
console.log(`Output tokens: ${billing.cost_breakdown.output_tokens}`);
console.log(`Token cost: ${billing.cost_breakdown.cost_usd} USD`);
console.log(`Wallet charge: ${billing.cost_usd} USD`);
```

```go [Go]
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

func main() {
	payload := map[string]interface{}{
		"model":  "gpt-5.6-terra",
		"system": "You are a senior software architect. Provide detailed, production-ready advice. Include code examples when relevant. Consider scalability, maintainability, and security.",
		"messages": []map[string]string{
			{"role": "user", "content": "Design a rate limiting system for a REST API that handles 10K req/s"},
		},
		"temperature": 0.4,
		"max_tokens":  4096,
	}
	body, _ := json.Marshal(payload)

	req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/chat/claude", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer fh_live_your_api_key")
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	var data map[string]interface{}
	json.Unmarshal(respBody, &data)

	choices := data["choices"].([]interface{})
	message := choices[0].(map[string]interface{})["message"].(map[string]interface{})
	fmt.Println(message["content"])

	billing := data["billing"].(map[string]interface{})
	fmt.Println("\n--- Billing ---")
	fmt.Printf("Method: %s\n", billing["method"])

	breakdown := billing["cost_breakdown"].(map[string]interface{})
	fmt.Printf("Input tokens: %.0f\n", breakdown["input_tokens"])
	fmt.Printf("Output tokens: %.0f\n", breakdown["output_tokens"])
	fmt.Printf("Token cost: %v USD\n", breakdown["cost_usd"])
	fmt.Printf("Wallet charge: %v USD\n", billing["cost_usd"])
}
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/chat/claude" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.6-terra",
    "system": "You are a senior software architect. Provide production-ready advice.",
    "messages": [
      {"role": "user", "content": "Design a rate limiting system for a REST API"}
    ],
    "temperature": 0.4,
    "max_tokens": 4096
  }'
```

:::

### Vision -- Analyzing Images

Send images to vision-capable models by passing a content array with both text and image URL objects. Supported on the GPT-5.6 and GPT-5.4 chat models.

::: code-group

```python [Python]
import requests

url = "https://apis.fotohub.app/v1/ai/chat/completions"
headers = {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json"
}

response = requests.post(url, json={
    "model": "gpt-5.4",
    "messages": [
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "Describe this image in detail. What objects are visible?"},
                {
                    "type": "image_url",
                    "image_url": {
                        "url": "https://example.com/photo.jpg"
                    }
                }
            ]
        }
    ],
    "max_tokens": 1024
}, headers=headers)

data = response.json()
print(data["choices"][0]["message"]["content"])
print(f"Cost (USD): {data['cost_usd']}")
```

```typescript [TypeScript]
const response = await fetch("https://apis.fotohub.app/v1/ai/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "gpt-5.4",
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "Describe this image in detail. What objects are visible?" },
          {
            type: "image_url",
            image_url: {
              url: "https://example.com/photo.jpg",
            },
          },
        ],
      },
    ],
    max_tokens: 1024,
  }),
});

const data = await response.json();
console.log(data.choices[0].message.content);
console.log(`Cost (USD): ${data.cost_usd}`);
```

```go [Go]
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

func main() {
	payload := map[string]interface{}{
		"model": "gpt-5.4",
		"messages": []map[string]interface{}{
			{
				"role": "user",
				"content": []map[string]interface{}{
					{"type": "text", "text": "Describe this image in detail. What objects are visible?"},
					{
						"type": "image_url",
						"image_url": map[string]string{
							"url": "https://example.com/photo.jpg",
						},
					},
				},
			},
		},
		"max_tokens": 1024,
	}
	body, _ := json.Marshal(payload)

	req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/chat/completions", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer fh_live_your_api_key")
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	var data map[string]interface{}
	json.Unmarshal(respBody, &data)

	choices := data["choices"].([]interface{})
	message := choices[0].(map[string]interface{})["message"].(map[string]interface{})
	fmt.Println(message["content"])
	fmt.Printf("Cost (USD): %.6f\n", data["cost_usd"])
}
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/chat/completions" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.4",
    "messages": [
      {
        "role": "user",
        "content": [
          {"type": "text", "text": "Describe this image in detail. What objects are visible?"},
          {"type": "image_url", "image_url": {"url": "https://example.com/photo.jpg"}}
        ]
      }
    ],
    "max_tokens": 1024
  }'
```

:::

::: tip Vision-Capable Models
Image input is accepted on the chat models. The examples above use `gpt-5.6-terra`.
:::

### Budget-friendly with GPT-5.6 Luna

::: code-group

```python [Python]
import requests

url = "https://apis.fotohub.app/v1/ai/chat/claude"
headers = {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json"
}

# GPT-5.6 Luna: cheapest option for simple tasks
# With margin: $0.0525 per 1M input tokens, $0.21 per 1M output tokens
response = requests.post(url, json={
    "model": "gpt-5.6-luna",
    "messages": [
        {"role": "user", "content": "Classify this review as positive/negative: 'Great product, fast shipping!'"}
    ],
    "temperature": 0.1,  # Low temp for classification
    "max_tokens": 10
}, headers=headers)

data = response.json()
print(data["choices"][0]["message"]["content"])  # "positive"
print(f"Cost: {data['billing']['cost_breakdown']['cost_usd']} USD")  # ~$0.000002
```

```typescript [TypeScript]
// GPT-5.6 Luna: $0.20 per 1M input tokens, $1.20 per 1M output
const response = await fetch("https://apis.fotohub.app/v1/ai/chat/claude", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fh_live_your_api_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "gpt-5.6-luna",
    messages: [
      { role: "user", content: "Classify this review as positive/negative: 'Great product, fast shipping!'" }
    ],
    temperature: 0.1,
    max_tokens: 10,
  }),
});

const data = await response.json();
console.log(data.choices[0].message.content); // "positive"
console.log(`Cost: ${data.billing.cost_breakdown.cost_usd} USD`);
```

```go [Go]
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

func main() {
	// GPT-5.6 Luna: for classification, extraction, simple tasks
	payload := map[string]interface{}{
		"model": "gpt-5.6-luna",
		"messages": []map[string]string{
			{"role": "user", "content": "Classify this review as positive/negative: 'Great product, fast shipping!'"},
		},
		"temperature": 0.1,
		"max_tokens":  10,
	}
	body, _ := json.Marshal(payload)

	req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/chat/claude", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer fh_live_your_api_key")
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	var data map[string]interface{}
	json.Unmarshal(respBody, &data)

	choices := data["choices"].([]interface{})
	message := choices[0].(map[string]interface{})["message"].(map[string]interface{})
	fmt.Println(message["content"]) // "positive"

	billing := data["billing"].(map[string]interface{})
	breakdown := billing["cost_breakdown"].(map[string]interface{})
	fmt.Printf("Cost: %v USD\n", breakdown["cost_usd"])
}
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/chat/claude" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.6-luna",
    "messages": [
      {"role": "user", "content": "Classify: positive or negative? Great product!"}
    ],
    "temperature": 0.1,
    "max_tokens": 10
  }'
```

:::

---

## OpenAI SDK Compatibility {#openai-sdk-compatibility}

The `/v1/ai/chat/completions` endpoint is a drop-in replacement for the OpenAI API. Use the official OpenAI SDK with your FOTOhub API key and base URL -- no code changes required beyond configuration.

::: code-group

```python [Python]
from openai import OpenAI

# Point the OpenAI client at FOTOhub
client = OpenAI(
    api_key="fh_live_your_api_key",
    base_url="https://apis.fotohub.app/v1/ai"
)

# Use exactly like the OpenAI API
response = client.chat.completions.create(
    model="gpt-5.6-luna",          # Any FOTOhub model ID
    messages=[
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": "Explain REST APIs in 3 sentences."}
    ],
    temperature=0.7,
    max_tokens=256,
    stream=False
)

print(response.choices[0].message.content)
print(f"Model: {response.model}")
print(f"Tokens: {response.usage.total_tokens}")
```

```typescript [TypeScript]
import OpenAI from "openai";

// Point the OpenAI client at FOTOhub
const client = new OpenAI({
  apiKey: "fh_live_your_api_key",
  baseURL: "https://apis.fotohub.app/v1/ai",
});

// Use exactly like the OpenAI API
const response = await client.chat.completions.create({
  model: "gpt-5.6-luna",          // Any FOTOhub model ID
  messages: [
    { role: "system", content: "You are a helpful assistant." },
    { role: "user", content: "Explain REST APIs in 3 sentences." },
  ],
  temperature: 0.7,
  max_tokens: 256,
  stream: false,
});

console.log(response.choices[0].message.content);
console.log(`Model: ${response.model}`);
console.log(`Tokens: ${response.usage?.total_tokens}`);
```

```go [Go]
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

// FOTOhub is OpenAI-compatible — use any HTTP client with the same payload format.
// For Go, use github.com/sashabaranov/go-openai or plain HTTP:
func main() {
	payload := map[string]interface{}{
		"model": "gpt-5.6-luna",
		"messages": []map[string]string{
			{"role": "system", "content": "You are a helpful assistant."},
			{"role": "user", "content": "Explain REST APIs in 3 sentences."},
		},
		"temperature": 0.7,
		"max_tokens":  256,
	}
	body, _ := json.Marshal(payload)

	// Same endpoint as OpenAI — just change the base URL
	req, _ := http.NewRequest("POST", "https://apis.fotohub.app/v1/ai/chat/completions", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer fh_live_your_api_key")
	req.Header.Set("Content-Type", "application/json")

	resp, _ := http.DefaultClient.Do(req)
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	var data map[string]interface{}
	json.Unmarshal(respBody, &data)

	choices := data["choices"].([]interface{})
	message := choices[0].(map[string]interface{})["message"].(map[string]interface{})
	fmt.Println(message["content"])
}
```

```bash [cURL]
# Same format as OpenAI — just change the URL and API key
curl -X POST "https://apis.fotohub.app/v1/ai/chat/completions" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.6-luna",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "Explain REST APIs in 3 sentences."}
    ],
    "temperature": 0.7,
    "max_tokens": 256
  }'
```

:::

::: info Migration from OpenAI
To migrate existing OpenAI integrations to FOTOhub:
1. Change `base_url` / `baseURL` to `https://apis.fotohub.app/v1/ai`
2. Replace your OpenAI API key with your FOTOhub key (`fh_live_...`)
3. Optionally change the `model` parameter to a FOTOhub model ID (`gpt-4o` still works: it is served and billed as `gpt-5.4`)

Standard OpenAI request bodies work as they are, including `stream` and `tools`. Model IDs outside the
[chat models](#chat-models) list return `400` with `model_not_available`, so replace any `claude-*`, `nova-*` or other provider IDs.
:::

---

## Error Responses

### 400 -- Invalid Request

```json
{
  "error": {
    "type": "invalid_request",
    "message": "messages array is required and must contain at least one message",
    "code": "missing_messages"
  }
}
```

### 402 -- Insufficient Funds

```json
{
  "error": {
    "type": "billing_error",
    "message": "Insufficient credits. Required: 2, available: 0",
    "code": "insufficient_funds",
    "credits_required": 2,
    "credits_available": 0
  }
}
```

### 429 -- Rate Limited

```json
{
  "error": {
    "type": "rate_limit",
    "message": "Rate limit exceeded. Please retry after 2 seconds.",
    "code": "rate_limited",
    "retry_after": 2
  }
}
```

---

## Rate Limits

::: danger Rate Limits by Tier
- **Free tier:** 10 requests/minute, 100 requests/day
- **Pro tier:** 60 requests/minute, 5,000 requests/day
- **Enterprise:** Custom limits -- contact support
- Streaming requests count as 1 request regardless of duration
:::
