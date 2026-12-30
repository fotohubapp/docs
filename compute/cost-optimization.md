# Cost Optimization

Instances are paid from the prepaid USD wallet for the time they run. These are the controls you have.

## 1. Estimate first

```bash
curl -X POST https://apis.fotohub.app/compute/v1/instances/estimate \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" -H "Content-Type: application/json" \
  -d '{"catalog_id": "g4dn.xlarge", "root_volume_size_gb": 100, "spot_instance": true, "max_runtime_hours": 10}'
```

## 2. Always set a runtime limit

`max_runtime_hours` (1-720, default 24) stops the instance when it is reached. Set it to what the job needs.

## 3. Use spot for restartable work

Spot prices are much lower (for example `g5.xlarge` $0.383 against $1.012 per hour in the seeded catalog). The machine can be reclaimed and cannot be stopped, only terminated.

## 4. Pick the smallest machine that fits

Watch `GET /instances/{id}/metrics` for CPU and network, and `nvidia-smi` on the machine for GPU use. `GET /instances/{id}/insights` suggests a stop when average CPU has been very low.

```bash
curl https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID/insights \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

A stopped instance can be resized (`POST /instances/{id}/resize`).

## 5. Stop or terminate what is idle

This stops every running on-demand instance, for example from your own cron job in the evening:

```python
import os
import requests

API = "https://apis.fotohub.app/compute/v1"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

for inst in requests.get(f"{API}/instances", headers=HEADERS).json()["instances"]:
    if inst["status"] == "running" and not inst.get("spot_instance"):
        requests.post(f"{API}/instances/{inst['id']}/stop", headers=HEADERS).raise_for_status()
```

## 6. Clean up what outlives an instance

- Release Elastic IPs (`DELETE /instances/{id}/elastic-ip`).
- Delete old snapshots and images.
- Disks attached after creation stay when detached and cannot be deleted through the API; prefer disks created with the instance.

## 7. Or do not run a machine at all

For standard image, video, audio and text generation, the [generation APIs](/api/getting-started) charge per result. See [Billing](/api/billing).
