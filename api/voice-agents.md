# Realtime Voice Agents API

A voice agent is a stored persona: instructions, voice, greeting, language and function tools.

::: danger Voice sessions are not available
Both session endpoints (`POST /v1/voice/agents/{agent_id}/sessions` and `POST /v1/voice/sessions`) answer `410` and charge nothing. There is no date for their return yet.

Your voice agents are kept. Listing, reading, creating, editing and deleting them works as before.
:::

What you can use today for spoken applications:

- [Transcription](/api/music-audio): speech to text
- [Chat](/api/chat-llm): the answer
- [Speech](/api/music-audio): text back to speech

---

## Voices

### List Voices

```http
GET /v1/voice/voices
```

Returns all realtime voices available to voice agents (26 multilingual
presets).

#### Response

```json
{
  "voices": [
    { "id": "eve", "name": "Eve", "language": "multilingual" },
    { "id": "ara", "name": "Ara", "language": "multilingual" }
  ],
  "count": 26
}
```

#### Example

::: code-group

```bash [cURL]
curl -X GET "https://apis.fotohub.app/v1/voice/voices" \
  -H "Authorization: Bearer fh_live_your_api_key"
```

```python [Python]
import requests

resp = requests.get(
    "https://apis.fotohub.app/v1/voice/voices",
    headers={"Authorization": "Bearer fh_live_your_api_key"},
)
print(resp.json())
```

```typescript [TypeScript]
const resp = await fetch("https://apis.fotohub.app/v1/voice/voices", {
  headers: { Authorization: "Bearer fh_live_your_api_key" },
});
console.log(await resp.json());
```

:::

---

## Agents

Agents are owned by the caller (`fh_live_*` key) and persisted, so they can
be reused across sessions.

### Create Agent

```http
POST /v1/voice/agents
```

Requires a write-scoped API key.

#### Body Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `name` | string | **Yes** | — | Display name, max 80 characters. |
| `instructions` | string | **Yes** | — | System prompt / persona, max 8000 characters. |
| `voice` | string | No | `eve` | One of the ids from `GET /v1/voice/voices`. |
| `greeting` | string | No | `null` | Opening line, max 500 characters. |
| `language` | string | No | `pl` | 2-8 character language hint (e.g. `pl`, `en`, `de`). |
| `tools` | array | No | `[]` | Function tools: `[{name, description, parameters}]`, max 24, `name` must match `^[a-zA-Z0-9_-]{1,64}$`. |
| `temperature` | number | No | `null` | Sampling temperature, `0.0`-`2.0`. |
| `metadata` | object | No | `{}` | Free-form key/value store. |

#### Response — `201 Created`

```json
{
  "id": "5b1a...",
  "name": "Support Agent",
  "instructions": "You are a calm, concise customer support agent...",
  "voice": "eve",
  "greeting": "Hi, how can I help you today?",
  "language": "en",
  "tools": [],
  "model": "fotohub-realtime-voice",
  "temperature": null,
  "metadata": {},
  "is_active": true,
  "created_at": "2026-09-18T10:00:00Z",
  "updated_at": "2026-09-18T10:00:00Z"
}
```

#### Example

::: code-group

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/voice/agents" \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Support Agent",
    "instructions": "You are a calm, concise customer support agent for FOTOhub.",
    "voice": "eve",
    "greeting": "Hi, how can I help you today?",
    "language": "en"
  }'
```

```python [Python]
import requests

resp = requests.post(
    "https://apis.fotohub.app/v1/voice/agents",
    headers={"Authorization": "Bearer fh_live_your_api_key"},
    json={
        "name": "Support Agent",
        "instructions": "You are a calm, concise customer support agent for FOTOhub.",
        "voice": "eve",
        "greeting": "Hi, how can I help you today?",
        "language": "en",
    },
)
agent = resp.json()
print(agent["id"])
```

```typescript [TypeScript]
const resp = await fetch("https://apis.fotohub.app/v1/voice/agents", {
  method: "POST",
  headers: {
    Authorization: "Bearer fh_live_your_api_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    name: "Support Agent",
    instructions: "You are a calm, concise customer support agent for FOTOhub.",
    voice: "eve",
    greeting: "Hi, how can I help you today?",
    language: "en",
  }),
});
const agent = await resp.json();
console.log(agent.id);
```

:::

### List Agents

```http
GET /v1/voice/agents
```

| Query Parameter | Type | Default | Description |
|------------------|------|---------|-------------|
| `limit` | integer | `50` | Max results, 1-200. |
| `offset` | integer | `0` | Pagination offset. |

#### Response

```json
{
  "agents": [ { "id": "5b1a...", "name": "Support Agent", "...": "..." } ],
  "count": 1,
  "limit": 50,
  "offset": 0
}
```

```bash [cURL]
curl -X GET "https://apis.fotohub.app/v1/voice/agents?limit=20" \
  -H "Authorization: Bearer fh_live_your_api_key"
```

### Get Agent

```http
GET /v1/voice/agents/{agent_id}
```

Returns `404` if the agent does not exist or is not owned by the caller.

```bash [cURL]
curl -X GET "https://apis.fotohub.app/v1/voice/agents/5b1a..." \
  -H "Authorization: Bearer fh_live_your_api_key"
```

### Update Agent

```http
PATCH /v1/voice/agents/{agent_id}
```

Requires a write-scoped API key. Partial update — send only the fields you
want to change. Accepts the same body fields as create, plus `is_active`
(boolean).

::: code-group

```bash [cURL]
curl -X PATCH "https://apis.fotohub.app/v1/voice/agents/5b1a..." \
  -H "Authorization: Bearer fh_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{ "greeting": "Thanks for calling FOTOhub support.", "is_active": true }'
```

```python [Python]
resp = requests.patch(
    "https://apis.fotohub.app/v1/voice/agents/5b1a...",
    headers={"Authorization": "Bearer fh_live_your_api_key"},
    json={"greeting": "Thanks for calling FOTOhub support.", "is_active": True},
)
```

```typescript [TypeScript]
await fetch("https://apis.fotohub.app/v1/voice/agents/5b1a...", {
  method: "PATCH",
  headers: {
    Authorization: "Bearer fh_live_your_api_key",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ greeting: "Thanks for calling FOTOhub support.", is_active: true }),
});
```

:::

### Delete Agent

```http
DELETE /v1/voice/agents/{agent_id}
```

Requires a write-scoped API key.

```json
{ "deleted": true, "id": "5b1a..." }
```

```bash [cURL]
curl -X DELETE "https://apis.fotohub.app/v1/voice/agents/5b1a..." \
  -H "Authorization: Bearer fh_live_your_api_key"
```

---

## Sessions

```http
POST /v1/voice/agents/{agent_id}/sessions
POST /v1/voice/sessions
```

Not available. Both answer `410` before anything is checked or charged:

```json
{
  "detail": "Voice sessions are not available in the API at the moment. Nothing was charged. Your voice agents are kept and can still be read and edited.",
  "code": "voice_sessions_unavailable"
}
```

Do not retry a `410`.

---

## Errors

| HTTP Code | Meaning |
|-----------|---------|
| 400 | Invalid parameter |
| 401 | Missing or invalid API key |
| 403 | Read-only key used on a write endpoint (create, update, delete) |
| 404 | Agent not found, or not owned by the caller |
| 410 | Voice sessions are not available; nothing was charged |
