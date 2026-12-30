# Firecracker microVM Sandboxes

Run Python in an isolated sandbox as a step of an agent workflow. The step is the `code.python` node (beta).

::: warning Not a standalone public API
There is no endpoint that executes a snippet directly. You add a `code.python` node to a workflow and run the workflow with the [Agent Engine API](/api/agents). Agents require the **Medium plan or higher**.
:::

## Running Code: the `code.python` Workflow Node

| Parameter | Type | Default | Notes |
|:---|:---|:---:|:---|
| `code` | string | required | Python source. Assign the return value to `result`. Expressions are not expanded inside it. |
| `timeout_s` | number | `30` | 1-120 seconds. |
| `memory_mb` | number | `512` | Requested memory, up to 1024. |

The global `input` is a dict with the data the node receives from the previous node.

### Create and run a workflow

```python
import os
import time
import requests

API = "https://apis.fotohub.app/engine/v1"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

code = """
import numpy as np
data = np.array([1, 2, 3, 4, 5])
result = {"mean": float(np.mean(data)), "std": float(np.std(data))}
"""

wf = requests.post(f"{API}/workflows", headers=HEADERS, json={
    "name": "sandbox-demo",
    "spec": {"nodes": [{"id": "py", "type": "code.python", "params": {"code": code, "timeout_s": 30}}], "edges": []},
})
wf.raise_for_status()
workflow_id = wf.json()["id"]

# a new workflow is a draft; an API key can only run an active one
requests.put(f"{API}/workflows/{workflow_id}", headers=HEADERS, json={"active": True}).raise_for_status()

run = requests.post(f"{API}/runs", headers=HEADERS, json={"workflow_id": workflow_id, "trigger_type": "api"})
run.raise_for_status()
run_id = run.json()["run_id"]

while True:
    body = requests.get(f"{API}/runs/{run_id}", headers=HEADERS).json()
    if body["run"]["status"] in ("succeeded", "failed", "cancelled", "timed_out"):
        break
    time.sleep(2)

for node in body["nodes"]:
    print(node["node_id"], node["status"], node.get("output"), node.get("error"))
```

The node's output carries `result` under `main`. The API key needs write access and, if it is scoped, the `compute` scope.

## Architecture: Firecracker KVM Isolation

The code runs on a separate host, inside a Firecracker microVM or, where one is not available, a container. It does not run on the Agent Engine server and does not see its environment.

## Security Boundary Guarantees

- Treat every call as a fresh environment; do not rely on files from an earlier call.
- Do not put secrets in the code or in the input.
- Do not rely on network access from inside the sandbox. To call a web service, use the `http.request` node.

## Resource Limits

- Time: 30 seconds by default, 120 at most.
- Memory: 512 MB requested by default, 1024 MB at most.

A failed or timed-out execution makes the node fail with the error message and `stderr`.

## Billing

Sandbox steps are billed as part of the workflow run. See [Agents](/api/agents) for how runs are charged and how to cap a run with `max_credits` or `usd_cap`.

## Libraries

Common data libraries are available (NumPy, pandas, SciPy, scikit-learn, Pillow) along with the standard library. If you depend on another package, check that it imports before building on it.

More snippets: [Sandbox recipes](/compute/sandbox-recipes).
