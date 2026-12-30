# Agent Workflows

The Agent Engine runs workflows: graphs of nodes that chain generation, language models, HTTP calls, app integrations and logic. Workflows can be started by API, on a schedule or by a signed webhook.

**Base URL:** `https://apis.fotohub.app/engine/v1`

**Authentication:** `Authorization: Bearer <token>`, with a session token or an API key (`fh_live_...`). An API key needs the `compute` scope (`catalog:read` is enough to list nodes and templates).

**Plan:** creating workflows and schedules needs a plan that includes agents (Medium or higher). Workflow, run, schedule and connection limits depend on the plan; a request over a limit is refused with a plan-limit error.

---

## Core Concepts

### WorkflowSpec

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `nodes` | NodeSpec[] | `[]` | Steps of the graph |
| `edges` | EdgeSpec[] | `[]` | Connections between nodes |
| `variables` | object | `{}` | Workflow-level variables |
| `trigger` | object \| null | `null` | `{"type": "manual" \| "schedule" \| "webhook" \| "event", "config": {}}` |
| `max_execution_time_s` | integer | `3600` | Wall-clock limit in seconds |
| `max_steps` | integer | `500` | Maximum node executions |
| `max_credits` | number \| null | `null` | Credit ceiling for a run |
| `usd_cap` | number \| null | `null` | USD ceiling for a run |
| `error_handler` | string | `"stop"` | `"stop"`, `"continue"` or `"retry"` |

A run that exceeds `max_credits` or `usd_cap` ends `failed`. The check happens after a node has been charged, so the total can exceed the cap by that node's cost.

### NodeSpec

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `id` | string | required | Unique in the workflow |
| `type` | string | required | A [node type](/api/agent-nodes), e.g. `fotohub.image.generate` |
| `params` | object | `{}` | Node parameters |
| `position` | [number, number] | `[0, 0]` | Canvas position |
| `credentials` | object | `{}` | Credential slot to connection id |
| `retry` | object \| null | `null` | Retry override |
| `timeout_s` | integer \| null | `null` | Node timeout |
| `continue_on_error` | boolean | `false` | Continue the run if this node fails |
| `disabled` | boolean | `false` | Skip the node |
| `notes` | string \| null | `null` | Free text |

### EdgeSpec

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `id` | string | required | Unique edge id |
| `source` / `target` | string | required | Node ids |
| `source_port` / `target_port` | string | `"main"` | Ports, e.g. `true`/`false` on `logic.if` |

### Template Expressions

Parameters that accept expressions can read earlier data and the run context:

```
{{ $json.field }}                      data from the previous node
{{ $node("img").output }}              output of a named node
{{ $workflow.variables.brand_name }}   workflow variable
{{ $trigger.body.message }}            what started the run
{{ $run.id }}   {{ $now.iso() }}
{{ $jmespath($json, "items[*].name") }}
```

---

## Node Categories

Triggers, logic and data, language-model and agent steps, image, video, audio, brand assets, social publishing, third-party apps and marketplaces, storage, and local tools. The full list with parameters is in the [Agent Nodes Reference](/api/agent-nodes); the live list for your account is `GET /engine/v1/nodes`.

---

## Endpoints: Workflows

| Method and path | Description |
|-----------------|-------------|
| `GET /engine/v1/workflows?limit=50&offset=0` | List workflows (`limit` 1-200) |
| `POST /engine/v1/workflows` | Create a draft workflow |
| `GET /engine/v1/workflows/{workflow_id}` | Get one |
| `PUT /engine/v1/workflows/{workflow_id}` | Update `name`, `description`, `spec`, `tags`, `active`, `base_version` |
| `DELETE /engine/v1/workflows/{workflow_id}` | Delete |
| `POST /engine/v1/workflows/{workflow_id}/duplicate` | Copy |
| `POST /engine/v1/workflows/validate` | Validate a spec |
| `POST /engine/v1/workflows/estimate-cost` | Credit quote for `{"nodes": [...]}` |
| `POST /engine/v1/workflows/{workflow_id}/publish` | Publish a version |
| `GET /engine/v1/workflows/{workflow_id}/versions` | List published versions |
| `POST /engine/v1/plans/generate` | Draft a spec from `{"brief": "..."}` (language-model call, charged) |

### Create Workflow

```bash
curl -X POST https://apis.fotohub.app/engine/v1/workflows \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: create-mug-1" \
  -d '{
    "name": "Product image",
    "spec": {
      "nodes": [
        {"id": "start", "type": "trigger.manual", "params": {}},
        {"id": "img", "type": "fotohub.image.generate",
         "params": {"model": "seedream-5-0-260128", "prompt": "{{ $json.prompt }}"}}
      ],
      "edges": [{"id": "e1", "source": "start", "target": "img"}]
    }
  }'
```

The response is the workflow row; keep its `id`. `Idempotency-Key` is optional: repeating the same key and body within 24 hours returns the first workflow.

A new workflow is a draft. Runs use the newest published version, or the draft if it was never published. While the workflow is not active, automatic starts (API key, webhook, schedule) are refused: publish it and set `active` to `true`.

---

## Endpoints: Runs

### Start a Run

`POST /engine/v1/runs`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `workflow_id` | string | yes | Workflow to run |
| `input` | object | no | Values for the trigger node |
| `trigger_type` | string | no | `"manual"` (default) or `"api"` |
| `credits_max` | number | no | Credit ceiling for this run |
| `spec_override` | WorkflowSpec | no | Run this spec instead of the saved one |
| `draft` | boolean | no | Run the working copy, not the published version |

The response contains `run_id`, `status` (`queued`), `target` (`published` or `draft`) and `estimated_credits`.

### List Runs

`GET /engine/v1/runs?workflow_id={workflow_id}&limit=50`

### Get Run Status

`GET /engine/v1/runs/{run_id}` returns `{"run": {...}, "nodes": [...]}`. `run.status` ends as `succeeded`, `failed`, `cancelled` or `timed_out`.

### Cancel, Retry, Resume

| Method and path | Description |
|-----------------|-------------|
| `POST /engine/v1/runs/{run_id}/cancel` | Cancel a run |
| `POST /engine/v1/runs/{run_id}/retry` | Start a new run from a finished, unsuccessful one |
| `POST /engine/v1/runs/{run_id}/resume` | Continue from the nodes that already succeeded |
| `GET /engine/v1/runs/watchdog/status` | State of the stalled-run watchdog |

### Human Approval and Signals

A run waiting on an approval node is listed by `GET /engine/v1/runs/{run_id}/pending-approvals`. Answer it with:

```json
{ "node_id": "approve_step", "decision": "approved", "notes": "Looks good" }
```

sent to `POST /engine/v1/runs/{run_id}/approve` (`decision` is `approved` or `rejected`). The generic `POST /engine/v1/runs/{run_id}/signals/{signal_name}` accepts `approve`, `webhook` or `cancel` with `{"payload": {...}}`.

### Stream Events (SSE)

`GET /engine/v1/runs/{run_id}/events?since_seq=0`

Each event's `event` name is its type (for example `run_started`, `node_started`, `node_finished`, `node_skipped`, `node_retrying`, `node_error`, `run_finished`) and its `data` is JSON with `seq`, `ts`, `node_id`, `event_type`, `payload`, `duration_ms`, `credits_used`. Reconnect with the last `seq` you saw. The stream closes after `run_finished`. The request needs the `Authorization` header, so use `fetch` or an HTTP client, not the browser `EventSource`.

---

## Endpoints: Schedules

| Method and path | Body |
|-----------------|------|
| `GET /engine/v1/schedules` | |
| `POST /engine/v1/schedules` | `workflow_id`, `cron` (5 fields), `timezone` (default `Europe/Warsaw`), `active` |
| `PATCH /engine/v1/schedules/{schedule_id}` | `active`, `cron`, `timezone` |
| `DELETE /engine/v1/schedules/{schedule_id}` | |

One active schedule per workflow (a second one answers 409). An invalid cron expression or time zone answers 422.

---

## Endpoints: Webhooks

Create a hook with `POST /engine/v1/webhooks` and `{"workflow_id": "..."}` (optionally your own `secret`). The response holds `id`, `path` and `hmac_secret`; the secret is shown only once. `POST /engine/v1/webhooks/{webhook_id}/rotate-secret` replaces it, `GET /engine/v1/webhooks` lists hooks.

The sender calls `POST /engine/v1/hooks/{webhook_id}/{path}` without a bearer token but with a signature:

| Scheme | Headers |
|--------|---------|
| FOTOhub | `x-fh-timestamp: <unix seconds>` and `x-fh-signature: hex(HMAC_SHA256(secret, "<timestamp>.<raw body>"))`, within 5 minutes |
| Stripe | `stripe-signature` |
| GitHub | `x-hub-signature-256` |

A signature over the body alone in `x-fh-signature` is refused for new hooks. A repeated delivery returns the earlier run with `"status": "duplicate"`. Bodies are limited to 5 MB.

```python
import hashlib, hmac, json, os, time, requests

secret = os.environ["HOOK_SECRET"]
url = "https://apis.fotohub.app/engine/v1/hooks/WEBHOOK_ID/PATH"
body = json.dumps({"prompt": "a red apple"}).encode()
ts = str(int(time.time()))
sig = hmac.new(secret.encode(), ts.encode() + b"." + body, hashlib.sha256).hexdigest()

r = requests.post(url, data=body, headers={
    "Content-Type": "application/json",
    "x-fh-timestamp": ts,
    "x-fh-signature": sig,
})
print(r.json())  # {"run_id": "...", "status": "queued"}
```

These are workflow trigger hooks. For notifications FOTOhub sends to you, see [Webhooks](/api/webhooks).

---

## Endpoints: Templates

| Method and path | Description |
|-----------------|-------------|
| `GET /engine/v1/templates` | Filters: `category`, `difficulty`, `industry`, `featured`, `limit` (1-200) |
| `GET /engine/v1/templates/{template_id}` | Template with its spec |
| `POST /engine/v1/templates/{template_id}/install` | Create a workflow from it |

---

## Endpoints: Connections

Connections hold third-party credentials for nodes. Secrets are never returned.

| Method and path | Description |
|-----------------|-------------|
| `GET /engine/v1/connections/catalog` | Supported providers and the fields each needs |
| `GET /engine/v1/connections` | Your connections |
| `POST /engine/v1/connections` | `provider`, `name`, `secret`, `metadata` |
| `PATCH /engine/v1/connections/{connection_id}` | `name`, `metadata` |
| `DELETE /engine/v1/connections/{connection_id}` | |
| `POST /engine/v1/connections/{connection_id}/test` | Check the credential |

Take the `provider` value and `secret` format from the catalog.

---

## Endpoints: Node Catalog

### List Node Types

`GET /engine/v1/nodes?category=fotohub.image` (also `subcategory`, `tag`). The response is `{"total", "categories", "nodes"}`, and each node carries its full definition. There is no per-type lookup.

`POST /engine/v1/nodes/test` runs one node with `{"type", "params"}` (charged unless `"simulate": true`). You can also define your own nodes with `POST /engine/v1/nodes`.

---

## Endpoints: Tools

| Method and path | Description |
|-----------------|-------------|
| `GET /engine/v1/tools/workflow/{workflow_id}` | Tools enabled for a workflow |
| `POST /engine/v1/tools/workflow/{workflow_id}` | `tool_id`, `category`, `active`, `config` |
| `DELETE /engine/v1/tools/workflow/{workflow_id}/{tool_id}` | Remove |
| `GET /engine/v1/tools/mcp` | Your registered MCP servers |
| `POST /engine/v1/tools/mcp` | `name`, `url`, `transport` (default `"http"`), `auth_token` |
| `POST /engine/v1/tools/mcp/{server_id}/discover` | Refresh the server's tool list |
| `PATCH /engine/v1/tools/mcp/{server_id}/allowed-tools` | `{"allowed_tools": [...]}` |
| `DELETE /engine/v1/tools/mcp/{server_id}` | Remove |

---

## Endpoints: Knowledge

Documents for retrieval in agent steps.

| Method and path | Description |
|-----------------|-------------|
| `GET /engine/v1/knowledge?workflow_id=...` | List |
| `POST /engine/v1/knowledge` | `title`, `source_type` (`text` or `url`), `text` or `source_url`, `workflow_id` |
| `POST /engine/v1/knowledge/upload` | Multipart: `file` (PDF, DOCX, CSV, TXT), `title`, `workflow_id` |
| `DELETE /engine/v1/knowledge/{doc_id}` | Delete |

---

## Endpoints: Analytics

| Method and path | Body |
|-----------------|------|
| `GET /engine/v1/analytics/criteria/{workflow_id}` | |
| `POST /engine/v1/analytics/criteria` | `workflow_id`, `name`, `description`, `weight`, `llm_prompt` |
| `DELETE /engine/v1/analytics/criteria/{id}` | |
| `GET /engine/v1/analytics/data-points/{workflow_id}` | |
| `POST /engine/v1/analytics/data-points` | `workflow_id`, `name`, `data_type`, `description`, `enum_values` |
| `DELETE /engine/v1/analytics/data-points/{id}` | |
| `GET /engine/v1/analytics/run-analyses/{workflow_id}` | |
| `POST /engine/v1/analytics/evaluate/{run_id}` | `force`, `sample_rate` |

---

## Endpoints: Tests

| Method and path | Description |
|-----------------|-------------|
| `GET /engine/v1/tests/workflow/{workflow_id}` | List tests |
| `POST /engine/v1/tests` | `workflow_id`, `name`, `kind`, `input`, `assertions` |
| `POST /engine/v1/tests/{test_id}/run` | Run a test (a real run, charged) |
| `GET /engine/v1/tests/{test_id}/runs` | History |
| `DELETE /engine/v1/tests/{test_id}` | Delete |

---

## Endpoints: Widget

`GET` and `PUT /engine/v1/widget/{workflow_id}` read and set the embeddable form of a workflow. Body fields: `workflow_id`, `interface`, `allowed_domains`, `collect_feedback`, `enabled`, `rate_limit_per_min`, `daily_credit_cap`, `theme`.

---

## Endpoints: Canary Deployments & Traffic Routing

`GET`, `POST` and `DELETE /engine/v1/workflows/{workflow_id}/canary` manage a split between two published versions.

```json
{
  "stable_version": 1,
  "canary_version": 2,
  "canary_weight_pct": 20,
  "sticky_session": true,
  "auto_rollback_threshold_pct": 5.0
}
```

---

## Endpoints: Incidents

| Method and path | Description |
|-----------------|-------------|
| `GET /engine/v1/incidents` | Failed executions kept for replay |
| `POST /engine/v1/incidents/{incident_id}/replay` | `override_params`, `override_incoming` |
| `PATCH /engine/v1/incidents/{incident_id}/status` | `status`, `resolution_notes` |

---

## Endpoints: Audit Trail

`GET /engine/v1/audit/workflow/{workflow_id}` and `GET /engine/v1/audit/recent`.

---

## Endpoints: Rate Limits & Concurrency Policies

`GET` and `PUT /engine/v1/rate-limits/workflow/{workflow_id}`. Fields: `max_concurrency`, `rate_limit_per_minute`, `burst_capacity`, `queue_timeout_s`.

---

## Endpoints: Workflow Simulator & Mocks

`POST /engine/v1/workflows/simulate` walks a spec with mocked node results, without calling services or charging. Body: `spec` (required), `initial_payload`, `mocks` (by node id), `assertions`.

---

## Endpoints: Vector Memory

| Method and path | Fields |
|-----------------|--------|
| `POST /engine/v1/memory/store` | `content`, `collection_name`, `namespace`, `category`, `tags`, `metadata`, `ttl_seconds` |
| `POST /engine/v1/memory/query` | `query`, `collection_name`, `namespace`, `top_k`, `min_similarity_threshold`, `filter_metadata` |
| `GET /engine/v1/memory/stats` | `collection_name`, `namespace` |
| `DELETE /engine/v1/memory/clear` | `collection_name`, `namespace` |

---

## Endpoints: Swarm Consensus

`POST /engine/v1/swarm/consensus` aggregates answers you supply:

```json
{
  "votes": [
    { "worker": "a", "decision": "APPROVE", "confidence": 0.95 },
    { "worker": "b", "decision": "APPROVE", "confidence": 0.90 },
    { "worker": "c", "decision": "REVIEW", "confidence": 0.55 }
  ],
  "aggregation_strategy": "weighted_confidence",
  "min_quorum": 2
}
```

`POST /engine/v1/swarm/evaluate` (`content`, `criteria`, `min_score`) scores text with simple rules, not with a language model. For model-based judging use the `analysis.evaluate` node.

---

## Code Examples

### Python: Create and Run a Workflow

```python
import os, time, requests

BASE = "https://apis.fotohub.app/engine/v1"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

spec = {
    "nodes": [
        {"id": "start", "type": "trigger.manual", "params": {}},
        {"id": "img", "type": "fotohub.image.generate",
         "params": {"model": "seedream-5-0-260128", "prompt": "{{ $json.prompt }}"}},
    ],
    "edges": [{"id": "e1", "source": "start", "target": "img"}],
}

wf = requests.post(f"{BASE}/workflows", headers=HEADERS,
                   json={"name": "Product image", "spec": spec}).json()

run = requests.post(f"{BASE}/runs", headers=HEADERS, json={
    "workflow_id": wf["id"],
    "draft": True,
    "input": {"prompt": "leather wallet on white background"},
}).json()

while True:
    data = requests.get(f"{BASE}/runs/{run['run_id']}", headers=HEADERS).json()
    status = data["run"]["status"]
    if status in ("succeeded", "failed", "cancelled", "timed_out"):
        break
    time.sleep(2)

print(status)
for node in data["nodes"]:
    print(node.get("node_id"), node.get("output"))
```

`draft: true` runs the unpublished working copy. With an API key on an inactive workflow the start is still refused; publish and activate it first.

### TypeScript: Stream Events

```typescript
const BASE = "https://apis.fotohub.app/engine/v1";
const headers = { Authorization: "Bearer YOUR_API_KEY" };

async function streamRun(runId: string): Promise<void> {
  const res = await fetch(`${BASE}/runs/${runId}/events`, { headers });
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    process.stdout.write(decoder.decode(value, { stream: true }));
  }
}
```

---

## Error Handling

`error_handler` in the spec: `stop` fails the run on the first failed node, `continue` carries on with other branches, `retry` retries first. A node's `continue_on_error` and `retry` override it.

API errors use the HTTP status (400, 401, 402, 403, 404, 409, 422, 429, 5xx) with a `detail` object or string in the JSON body.

---

## Limits and Pricing

Nodes that generate media or call a language model are charged; logic and HTTP nodes are not metered for generation. Ask `POST /engine/v1/workflows/estimate-cost` before running, and set `max_credits` or `usd_cap` on workflows that loop or use agents.

---

## Related APIs

- [Agent Nodes Reference](/api/agent-nodes)
- [Voice Agents](/api/voice-agents): stored voice personas, a separate product from these workflows. Voice sessions are not available at the moment.
- [Realtime Voice](/api/realtime-voice)
