# GPU & CPU On-Demand Rental

Rent a single machine by the hour: a GPU (NVIDIA T4 or A10G) or a CPU instance, with SSH access. All calls go to `https://apis.fotohub.app/compute/v1`. The full list of fields is in the [API reference](/api/cloud-computing).

::: info Payment
Instances are paid from the prepaid **USD wallet**. You need at least $0.50 (and one hour of the chosen machine) to create one.
:::

## GPU Family Catalog & Hardware Specifications

| Instance type | GPU | GPU memory | vCPU | RAM | On-demand / h | Spot / h |
|---------------|-----|------------|------|-----|---------------|----------|
| `g4dn.xlarge` | 1x NVIDIA T4 | 16 GB | 4 | 16 GB | $0.528 | $0.198 |
| `g4dn.2xlarge` | 1x NVIDIA T4 | 16 GB | 8 | 32 GB | $0.753 | $0.272 |
| `g5.xlarge` | 1x NVIDIA A10G | 24 GB | 4 | 16 GB | $1.012 | $0.383 |
| `g5.2xlarge` | 1x NVIDIA A10G | 24 GB | 8 | 32 GB | $1.202 | $0.449 |
| `g5.4xlarge` | 1x NVIDIA A10G | 24 GB | 16 | 64 GB | $1.612 | $0.602 |

Prices are the seeded catalog values. Read the current ones from `GET /catalog`. CPU types (`t3`, `m5`, `c5`, `r5`) are listed in the [API reference](/api/cloud-computing#available-instance-types-catalog-partial).

## Spot vs On-Demand Decision

Spot (`"spot_instance": true`) is cheaper but the machine can be reclaimed at any time, and it cannot be stopped and started again, only terminated. Use it for work that saves checkpoints off the machine. Use on-demand for anything that must stay up.

## Billing & Cost Management

The hourly rate is charged for the time the instance is running. Get an estimate that includes the disk before you launch:

```bash
curl -X POST https://apis.fotohub.app/compute/v1/instances/estimate \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"catalog_id": "g5.xlarge", "root_volume_size_gb": 100, "max_runtime_hours": 8}'
```

The estimate accepts an instance type; creating an instance needs the catalog `id`.

## Launch a GPU Instance

```python
import os
import requests

API = "https://apis.fotohub.app/compute/v1"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

machines = requests.get(f"{API}/catalog", headers=HEADERS).json()["machines"]
machine = next(m for m in machines if m.get("instance_type") == "g5.xlarge")

res = requests.post(f"{API}/instances", headers=HEADERS, json={
    "name": "gpu-worker",
    "catalog_id": machine["id"],
    "os_image": "ubuntu-2204-lts",
    "root_volume_size_gb": 150,
    "max_runtime_hours": 8,
    "spot_instance": False,
})
res.raise_for_status()
instance = res.json()["instance"]
print(instance["status"], instance.get("status_message"))
```

A `200` with `status: "error"` means the launch failed; read `status_message`.

## Connect over SSH

Wait until `status` is `running` and `ip_address` is set, then:

```bash
curl -s -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  "https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID/ssh-key" | jq -r .private_key > key.pem
chmod 600 key.pem
ssh -i key.pem ubuntu@YOUR_INSTANCE_IP
```

If the connection times out, open port 22 for your own address:

```bash
curl -X POST https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID/security-rules \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"protocol": "tcp", "port": 22, "cidr": "203.0.113.10/32"}'
```

On the machine, `nvidia-smi` shows whether the NVIDIA driver is present. The OS images are stock distribution images, so install it if it is missing (on Ubuntu: `sudo apt-get install -y nvidia-driver-535 && sudo reboot`).

## Lifecycle

```bash
BASE=https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID
AUTH="Authorization: Bearer $FOTOHUB_API_KEY"

curl -X POST -H "$AUTH" $BASE/stop       # disk kept, no hourly charge
curl -X POST -H "$AUTH" $BASE/start
curl -X POST -H "$AUTH" $BASE/reboot
curl -X POST -H "$AUTH" -H "Content-Type: application/json" $BASE/resize -d '{"instance_type": "g5.2xlarge"}'   # only while stopped
curl -X POST -H "$AUTH" $BASE/terminate  # deletes the machine and its root disk
```

The public IP can change on stop/start. See [Elastic IP](/compute/networking-dns#elastic-ip-static-public-ip).
