# Cron Schedules

Start an agent workflow on a timetable. Base URL: `https://apis.fotohub.app/engine/v1`. Schedules belong to agents, which require the **Medium plan or higher**.

Schedules that start generation jobs are a different feature: see [Compute Jobs](/api/compute-jobs#schedules).

## Create a schedule

The workflow must be yours and active. See [Agents](/api/agents) for how to create one.

```bash
curl -X POST https://apis.fotohub.app/engine/v1/schedules \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"workflow_id": "YOUR_WORKFLOW_ID", "cron": "0 8 * * 1-5", "timezone": "Europe/Warsaw"}'
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `workflow_id` | string | required | The workflow to run |
| `cron` | string | required | Cron expression |
| `timezone` | string | `Europe/Warsaw` | IANA time zone name |
| `active` | boolean | `true` | Whether it fires |

The answer is the stored schedule, including `id` and `next_run_at`.

## List, change, delete

```bash
curl https://apis.fotohub.app/engine/v1/schedules -H "Authorization: Bearer $FOTOHUB_API_KEY"

curl -X PATCH https://apis.fotohub.app/engine/v1/schedules/YOUR_SCHEDULE_ID \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" -H "Content-Type: application/json" \
  -d '{"active": false}'

curl -X DELETE https://apis.fotohub.app/engine/v1/schedules/YOUR_SCHEDULE_ID \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

`GET` returns `{"schedules": [...]}`; `PATCH` accepts `active`, `cron` and `timezone`.

## Cron expressions

| Expression | Runs |
|------------|------|
| `*/15 * * * *` | every 15 minutes |
| `0 * * * *` | every hour |
| `0 8 * * *` | daily at 08:00 |
| `0 8 * * 1-5` | weekdays at 08:00 |
| `0 0 1 * *` | on the first day of each month |

## Errors

| Status | Meaning |
|--------|---------|
| `404` | The workflow or schedule is not yours or does not exist |
| `409` | The workflow already has an active schedule |
| `422` | Invalid cron expression or unknown time zone |

A plan that does not include schedules, or has reached its number of schedules, is refused.
