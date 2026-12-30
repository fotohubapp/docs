# Gabriel AI Orchestrator

Gabriel is FOTOhub's intelligent platform orchestrator — a proprietary AI layer that classifies user intent, routes requests to optimal features, selects the best available model, builds prompts, and orchestrates multi-step workflows.

Gabriel calls are not charged (they are rate limited by plan) and provide real-time suggestions, streaming responses, and proactive recommendations.

All authenticated Gabriel endpoints accept your standard API key (`fh_live_*`) via the `Authorization: Bearer` header — the same key you use for every other endpoint. A Supabase session JWT is also accepted (used by the web dashboard), but no separate credential is required for API integrations.

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/v1/ai/gabriel` | API key or JWT | Classify intent and route (single-shot) |
| POST | `/v1/ai/gabriel/stream` | API key or JWT | Streaming orchestration (SSE) |
| POST | `/v1/ai/gabriel/suggest` | None | Lightweight autocomplete suggestions |
| POST | `/v1/ai/gabriel/recommend` | None | Proactive context-aware recommendations |
| POST | `/v1/ai/translate` | API key or JWT | Translate text |

---

## POST /v1/ai/gabriel

Classify user intent and return a routing decision with optimal model selection, credit estimation, and contextual tips.

**Rate limit:** depends on your plan

**Authentication:** API key (`fh_live_*`) or Supabase session JWT

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `prompt` | string | Yes | User's natural language request (max 1000 chars) |
| `language` | string | No | Language code (default: `"pl"`) |
| `context` | object | No | Additional context for better classification |
| `enhance_prompt` | boolean | No | When true, Gabriel enriches the prompt using model-specific architecture knowledge |

#### Context Object

| Field | Type | Description |
|-------|------|-------------|
| `user_tier` | string | User's subscription tier (`"free"`, `"pro"`, `"business"`) |
| `credits_remaining` | integer | Remaining balance, used to steer model choice |
| `recent_tools` | string[] | Last 5 features the user used |
| `brand_id` | string | Active brand kit ID (for brand-aware suggestions) |

### Response

| Field | Type | Description |
|-------|------|-------------|
| `action` | string | `"route"` \| `"answer"` \| `"workflow"` \| `"error"` |
| `target` | string | Feature path to navigate to (e.g., `/generate/image`) |
| `params` | object | Pre-configured parameters for the target feature |
| `model_selected` | string | Optimal available model for the request |
| `suggested_actions` | array | Alternative actions the user might want |
| `confidence` | float | Classification confidence (0.0 - 1.0) |
| `credits_estimated` | integer | Rough estimate in web-app credits. It is not an API price; API prices are in `GET /v1/pricing` |
| `tips` | string[] | Contextual prompt engineering tips |

### Actions

| Action | Description |
|--------|-------------|
| `route` | Navigate user to a FOTOhub feature with pre-filled parameters |
| `answer` | Direct text response (FAQ, help, platform guidance) |
| `workflow` | Multi-step task requiring sequential operations |
| `error` | Classification failed or timed out |

### Examples

:::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

result = client.gabriel_classify(
    "Generate a cinematic photo of a sunset over mountains",
    language="en",
    enhance_prompt=True,
)
print(result["action"], result.get("target"), result.get("model_selected"))
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });

const result = await client.gabrielClassify({
  prompt: "Make a 5-second video of a cat walking through a garden",
  language: "en",
});
console.log(result.action, result.target, result.model_selected);
```

```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/ai/gabriel \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -d '{"prompt": "Create a brand identity for my coffee shop", "language": "en", "enhance_prompt": true}'
```

::::

A classification that fails or times out still answers `200`, with `"action": "error"`. Check `action` before using the other fields.

---

## POST /v1/ai/gabriel/stream

Streaming orchestration via Server-Sent Events (SSE). Provides progressive feedback as Gabriel processes the request — reduces perceived latency and enables real-time UX.

**Rate limit:** depends on your plan

**Authentication:** API key (`fh_live_*`) or Supabase session JWT

### Request Body

Same as `/v1/ai/gabriel`. The Python SDK has `client.gabriel_stream(prompt)`; the TypeScript SDK 1.10.0 has no stream method, so use `fetch`.

### SSE Event Types

Events are sent as `data: {json}\n\n` lines. The stream ends with `data: [DONE]\n\n`.

| Event Type | Description | Fields |
|------------|-------------|--------|
| `thinking` | Gabriel is processing | `content` (may be empty) |
| `routing` | Intent classified | `tool`: tool being called |
| `result` | Final routing decision | Same fields as single-shot response |
| `error` | Processing failed | `message`: error description |

### Example

```typescript
const response = await fetch('https://apis.fotohub.app/v1/ai/gabriel/stream', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_API_KEY'
  },
  body: JSON.stringify({
    prompt: 'Generate a portrait photo with dramatic lighting',
    language: 'en'
  })
});

const reader = response.body!.getReader();
const decoder = new TextDecoder();

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const text = decoder.decode(value);
  for (const line of text.split('\n')) {
    if (line.startsWith('data: ')) {
      const data = line.slice(6);
      if (data === '[DONE]') break;

      const event = JSON.parse(data);
      switch (event.type) {
        case 'thinking':
          console.log('Processing:', event.content);
          break;
        case 'routing':
          console.log('Using tool:', event.tool);
          break;
        case 'result':
          console.log('Route:', event.target, event.model_selected);
          console.log('Tips:', event.tips);
          break;
      }
    }
  }
}
```

### Stream Timeline

```
Client                    Gabriel
  |--- POST /stream ------->|
  |<-- thinking: "..." ------|  (immediate, <100ms)
  |<-- routing: {...} -------|  (after intent classification)
  |<-- result: {...} --------|  (final decision + tips)
  |<-- data: [DONE] ---------|
```

---

## POST /v1/ai/gabriel/suggest

Lightweight autocomplete suggestions. No language-model call. Use this for keystroke-speed suggestions as the user types.

**Authentication:** None required

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `partial` | string | Yes | Partial user input (min 2 chars; only the last 200 are used) |
| `tab` | string | No | Current tab context: `"all"`, `"image"`, `"video"`, `"audio"` |
| `page` | string | No | Current page path (e.g., `/generate/new`) |

### Response

| Field | Type | Description |
|-------|------|-------------|
| `suggestions` | array | Up to 5 ranked suggestions |

#### Suggestion Object

| Field | Type | Description |
|-------|------|-------------|
| `text` | string | Suggestion text |
| `category` | string | `"prompt"` \| `"tip"` \| `"model"` \| `"feature"` |
| `target` | string | Optional navigation target |
| `icon` | string | Optional icon identifier |

### Example

::: code-group

```typescript [TypeScript]
// Debounce to 300ms for optimal UX
const suggestions = await fetch('https://apis.fotohub.app/v1/ai/gabriel/suggest', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    partial: 'portrait photo',
    tab: 'image',
    page: '/generate/new'
  })
}).then(r => r.json());

// {
//   "suggestions": [
//     { "text": "portrait photo, studio lighting, shallow depth of field, 8K", "category": "prompt", "icon": "camera" },
//     { "text": "Try Seedream for best portrait quality (1 credit)", "category": "tip", "icon": "sparkles" },
//     { "text": "Use face enhancement for portrait shots", "category": "feature", "target": "/tools/enhance", "icon": "wand" }
//   ]
// }
```

```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/ai/gabriel/suggest \
  -H "Content-Type: application/json" \
  -d '{"partial": "sunset", "tab": "image"}'
```

:::

### Integration Pattern

```typescript
// Recommended: debounced suggestions with local fallback
let debounceTimer: number;

function onInputChange(value: string) {
  // Show local suggestions immediately
  showLocalSuggestions(value);

  // Fetch API suggestions after 300ms pause
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(async () => {
    if (value.length >= 2) {
      const { suggestions } = await fetchSuggestions(value);
      if (suggestions.length > 0) {
        replaceSuggestions(suggestions); // API results take priority
      }
    }
  }, 300);
}
```

---

## POST /v1/ai/gabriel/recommend

Proactive context-aware recommendations. Returns 1-3 relevant tips based on the user's current state. Template-based, no language-model call.

**Authentication:** None required

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `page` | string | No | Current page path |
| `recent_actions` | string[] | No | Last few actions taken |
| `credits_remaining` | integer | No | Remaining balance |
| `has_brand` | boolean | No | Whether user has a brand kit |

### Response

| Field | Type | Description |
|-------|------|-------------|
| `recommendations` | array | Up to 3 contextual recommendations |

#### Recommendation Object

| Field | Type | Description |
|-------|------|-------------|
| `text` | string | Recommendation text |
| `target` | string | Navigation target |
| `icon` | string | Icon identifier |

### Example

```bash
curl -X POST https://apis.fotohub.app/v1/ai/gabriel/recommend \
  -H "Content-Type: application/json" \
  -d '{
    "page": "/generate/new",
    "credits_remaining": 5,
    "has_brand": false
  }'
```

---

## POST /v1/ai/translate

Translate text between languages using FOTOhub's built-in translation engine.

**Rate limit:** depends on your plan

**Authentication:** API key (`fh_live_*`) or Supabase session JWT

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `text` | string | Yes | Text to translate (max 10,000 chars) |
| `target_language` | string | Yes | Target language code (e.g., `"en"`, `"pl"`, `"de"`) |
| `source_language` | string | No | Source language (auto-detected if omitted) |

### Response

| Field | Type | Description |
|-------|------|-------------|
| `translated_text` | string | The translation |
| `source_language` | string | Detected/specified source language |
| `target_language` | string | Target language |
| `character_count` | integer | Character count of translated text |

### Examples

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

result = client.translate(
    text="The quick brown fox jumps over the lazy dog",
    target_language="pl"
)
# { "translated_text": "Szybki brązowy lis przeskakuje nad leniwym psem", ... }
```

```typescript [TypeScript]
const response = await fetch('https://apis.fotohub.app/v1/ai/translate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer YOUR_API_KEY' },
  body: JSON.stringify({
    text: 'Bonjour le monde',
    target_language: 'en',
    source_language: 'fr'
  })
});

const { translated_text } = await response.json();
// "Hello world"
```

```bash [cURL]
curl -X POST https://apis.fotohub.app/v1/ai/translate \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Hallo Welt",
    "target_language": "en"
  }'
```

:::

---

## Orchestrator Capabilities

Gabriel routes a request to image, video, music or 3D generation, chat, image editing, brand kit or platform tools, answers platform questions, or returns a multi-step plan with `action: "workflow"`. It returns a routing decision; it does not run the generation. When you call a model yourself, take its ID from `GET https://apis.fotohub.app/v1/models`.

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Gabriel timeout or model error | `200` with `"action": "error"` (the stream sends an `error` event) |
| Translate timeout or model error | `200` with the original text in `translated_text` |
| Rate limit exceeded | HTTP 429 |
| Missing or invalid key | HTTP 401 |
| Missing or too long `prompt` / `text` | HTTP 422 |

---

## Integration Patterns

### Building a Conversational Assistant

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

def handle_user_message(message: str):
    result = client.gabriel_classify(message, language="en", enhance_prompt=True)
    if result["action"] == "route":
        return {"open": result["target"], "params": result.get("params")}
    if result["action"] == "workflow":
        return {"steps": result["params"]["steps"]}
    if result["action"] == "answer":
        return {"message": result["answer"]}
    return {"message": "I could not understand that request."}
```

### Autocomplete Suggestions

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });
const suggestions = await client.gabrielSuggest({ partial: "portrait photo", tab: "image" });
for (const item of suggestions) console.log(item.category, item.text);
```

### Multi-language App with Auto-translation

```typescript
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });

async function translateUI(texts: string[], target: string) {
  const results = await Promise.all(
    texts.map((text) => client.translate({ text, target_language: target })),
  );
  return results.map((r) => r.translated_text);
}
```
