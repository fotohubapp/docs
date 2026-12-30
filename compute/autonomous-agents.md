# Autonomous Agent Compute & Execution

An agent on FOTOhub is a workflow in the Agent Engine: nodes for models, tools, code and integrations, run on the server and followed through the runs API. The full reference is [Agents API](/api/agents). Agents require the **Medium plan or higher**.

There is no separate "task" endpoint: you create a workflow once and start runs of it.

## Launching an Autonomous Task

Base URL: `https://apis.fotohub.app/engine/v1`. Authenticate with `Authorization: Bearer $FOTOHUB_API_KEY`.

| Step | Call |
|------|------|
| Create the agent | `POST /workflows` with `{name, spec: {nodes, edges}}` |
| Activate it (new workflows are drafts) | `PUT /workflows/{workflow_id}` with `{"active": true}` |
| Start a run | `POST /runs` with `{workflow_id, input?, credits_max?, idempotency_key?}` |
| Read status and node results | `GET /runs/{run_id}` |
| Follow events | `GET /runs/{run_id}/events?since_seq=0` |
| Cancel | `POST /runs/{run_id}/cancel` |

```bash
curl -X POST https://apis.fotohub.app/engine/v1/runs \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"workflow_id": "YOUR_WORKFLOW_ID", "input": {"topic": "spring collection"}, "credits_max": 50}'
```

To see the node types you can use, call `GET https://apis.fotohub.app/engine/v1/nodes`.

## Budget Controls & Safeguards

- `credits_max` on a run, or `max_credits` / `usd_cap` in the workflow spec, caps spending.
- `max_steps` and `max_execution_time_s` in the spec bound the length of a run.

## Human-in-the-Loop Controls

Workflows can pause for approval: `GET /runs/{run_id}/pending-approvals`, then `POST /runs/{run_id}/approve`. See [Agents API](/api/agents).

## Running Code and Longer Jobs

- Python inside a workflow: the [`code.python` node](/compute/agent-sandboxes).
- A whole machine for long or GPU work: [instances](/compute/gpu-rental).
- Runs on a timetable: [Cron schedules](/compute/cron-schedules).
