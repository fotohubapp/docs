# Cloud Compute & Sandboxes Architecture: The Complete Guide

FOTOhub offers two ways to run your own code: virtual machines you control, and short-lived Python sandboxes inside agent workflows.

## 1. Introduction: What is FOTOhub Compute and Who is it For?

| | Instances | Sandboxes |
|---|-----------|-----------|
| What you get | A CPU or GPU virtual machine (AWS EC2) with SSH | A function that runs your Python and returns a value |
| How you call it | `https://apis.fotohub.app/compute/v1` | a `code.python` node in an [agent workflow](/compute/agent-sandboxes) |
| Lifetime | until you stop or terminate it | one call, at most 120 seconds |
| Paid from | prepaid USD wallet, by running time | the workflow run |
| Typical use | model serving, ComfyUI, training, renders, your own services | data transforms, parsing, small calculations |

Neither has methods in the Python or TypeScript SDK or commands in the CLI. Use the HTTP API.

If you only need generated images, video, audio or text, you do not need a machine: call the [generation APIs](/api/getting-started).

## 2. High-Level Architecture & Control Plane

```mermaid
flowchart LR
    You["Your code"] --> GW["apis.fotohub.app"]
    GW --> CE["/compute/v1: Compute service"]
    GW --> AE["/engine/v1: Agent Engine"]
    CE --> EC2["EC2 instances and EBS disks"]
    AE --> SB["Sandbox (code.python node)"]
```

## 3. Quick Start

```bash
export FOTOHUB_API_KEY="YOUR_API_KEY"
API=https://apis.fotohub.app/compute/v1
AUTH="Authorization: Bearer $FOTOHUB_API_KEY"

# 1. Can this account create instances?
curl -s -H "$AUTH" $API/instances/eligibility

# 2. Pick a machine and take its "id"
curl -s -H "$AUTH" $API/catalog | jq '.machines[] | select(.instance_type=="t3.medium") | {id, hourly_rate_usd}'

# 3. Create it (stops by itself after 1 hour)
curl -s -X POST -H "$AUTH" -H "Content-Type: application/json" $API/instances \
  -d '{"name":"first","catalog_id":"CATALOG_ID","max_runtime_hours":1}'

# 4. Terminate it
curl -s -X POST -H "$AUTH" $API/instances/YOUR_INSTANCE_ID/terminate
```

## 4. What to Know Before You Start

- **Wallet:** at least $0.50 (and one hour of the machine) before launch; an empty wallet stops your instances.
- **Limits:** 5 instances per user; 120 reads and 30 writes per minute.
- **Images:** stock Ubuntu, Debian, Rocky Linux and Windows Server images. GPU drivers may need to be installed by you.
- **Region:** `eu-central-1` by default. If it runs out of vCPU capacity an instance can be started in `us-east-1`; check `region` in the response.
- **Custom images** can be created, but `POST /instances` cannot boot them.

## 5. Where to Go Next

- [Cloud Computing API reference](/api/cloud-computing)
- [GPU & CPU rental](/compute/gpu-rental)
- [Volumes, snapshots and images](/compute/volumes-storage)
- [Networking and DNS](/compute/networking-dns)
- [Startup scripts and presets](/compute/startup-scripts-presets)
- [Sandboxes](/compute/agent-sandboxes)
- [Troubleshooting](/compute/troubleshooting)
