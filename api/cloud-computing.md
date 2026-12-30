# FOTOhub Cloud Computing API

Provision and manage CPU and GPU virtual machines (AWS EC2) over HTTP: instances, disks, snapshots, images, firewall rules, static IPs and DNS. There are no methods for this in the `fotohub` Python or TypeScript SDK and no CLI commands: use any HTTP client.

::: info Base URL
`https://apis.fotohub.app/compute/v1`

The default region is `eu-central-1` (Frankfurt).
:::

## Architecture Overview

Your request goes through `apis.fotohub.app/compute/` to the Compute service, which calls AWS EC2 on your behalf. Every instance belongs to your account; other users cannot read or control it.

## Authentication

Send your API key (or a console session token) as a bearer token. `X-API-Key: <key>` is accepted as well.

```bash
curl https://apis.fotohub.app/compute/v1/instances \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

## Billing & Wallet

Instances are paid from your **prepaid USD wallet**, not from plan credits.

- You need at least $0.50 in the wallet to create an instance, and at least one hour of the chosen machine's price if that is more (`402`).
- Running instances are charged periodically for elapsed time at the catalog hourly rate, converted at the current exchange rate, so the debit can differ slightly from `hourly_rate_usd`.
- When the wallet is empty, running instances are stopped automatically.
- A stopped instance is not charged the hourly compute rate.
- `max_runtime_hours` (1-720, default 24) stops the instance when it is reached.

Check before you create:

```bash
curl https://apis.fotohub.app/compute/v1/instances/eligibility \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

```json
{"allowed": true, "tier": "medium", "wallet_balance": 25.0, "wallet_currency": "USD"}
```

When `allowed` is `false` the body also carries `reason` and `message`.

## Limits & Quotas

| Limit | Value |
|-------|-------|
| Instances per user (not terminated) | 5 |
| Requests per minute, per key | 120 `GET`, 30 `POST`/`PUT`/`DELETE` |
| Root disk | 10-4096 GB (default 50) |
| Extra disks at creation | 8 |
| Security rules at creation | 20 |
| Labels | 10 |
| DNS zones | 10 |
| Alarms | 50 |

Errors are returned as `{"detail": "..."}`.

## Reference Tables

### EBS Volume Types

`root_volume_type` and volume `type` take AWS EBS type names. The volume endpoint accepts `gp3` (default), `gp2`, `io2`, `io1`, `st1`, `sc1`.

### OS Images

`os_image` values. Not every image exists in every region (`400 No AMI for <image> in <region>`).

| `os_image` | Regions |
|------------|---------|
| `ubuntu-2204-lts` (default) | us-east-1, us-east-2, us-west-1, us-west-2, eu-central-1, eu-west-1, eu-west-2, eu-west-3, eu-north-1, ap-southeast-1, ap-northeast-1 |
| `debian-12` | us-east-1, us-east-2, us-west-2, eu-central-1, eu-west-1, eu-west-2, eu-north-1 |
| `rocky-linux-9` | us-east-1, us-east-2, us-west-2, eu-central-1, eu-west-1 |
| `windows-server-2022` | us-east-1, us-west-2, eu-central-1, eu-west-1 |

These are stock distribution images. On a GPU machine, run `nvidia-smi` and install the NVIDIA driver if it is missing.

### Available Instance Types Catalog (Partial)

The live list and prices come from [`GET /catalog`](#_1-catalog). The table shows the EC2 entries the catalog is seeded with.

| Instance type | vCPU | RAM (GB) | GPU memory | On-demand / h | Spot / h |
|---------------|------|----------|------------|---------------|----------|
| `t3.micro` | 2 | 1 | - | $0.010 | $0.002 |
| `t3.small` | 2 | 2 | - | $0.020 | $0.007 |
| `t3.medium` | 2 | 4 | - | $0.042 | $0.015 |
| `t3.large` | 2 | 8 | - | $0.084 | $0.030 |
| `t3.xlarge` | 4 | 16 | - | $0.168 | $0.057 |
| `t3.2xlarge` | 8 | 32 | - | $0.336 | $0.114 |
| `m5.large` | 2 | 8 | - | $0.096 | $0.037 |
| `m5.xlarge` | 4 | 16 | - | $0.193 | $0.074 |
| `m5.2xlarge` | 8 | 32 | - | $0.385 | $0.143 |
| `m5.4xlarge` | 16 | 64 | - | $0.770 | $0.284 |
| `c5.large` | 2 | 4 | - | $0.086 | $0.032 |
| `c5.xlarge` | 4 | 8 | - | $0.170 | $0.064 |
| `c5.2xlarge` | 8 | 16 | - | $0.341 | $0.128 |
| `c5.4xlarge` | 16 | 32 | - | $0.681 | $0.254 |
| `r5.large` | 2 | 16 | - | $0.126 | $0.047 |
| `r5.xlarge` | 4 | 32 | - | $0.252 | $0.094 |
| `r5.2xlarge` | 8 | 64 | - | $0.504 | $0.190 |
| `g4dn.xlarge` (NVIDIA T4) | 4 | 16 | 16 GB | $0.528 | $0.198 |
| `g4dn.2xlarge` (NVIDIA T4) | 8 | 32 | 16 GB | $0.753 | $0.272 |
| `g5.xlarge` (NVIDIA A10G) | 4 | 16 | 24 GB | $1.012 | $0.383 |
| `g5.2xlarge` (NVIDIA A10G) | 8 | 32 | 24 GB | $1.202 | $0.449 |
| `g5.4xlarge` (NVIDIA A10G) | 16 | 64 | 24 GB | $1.612 | $0.602 |

## Instance Lifecycle

`status` values are lowercase: `provisioning`, `pending`, `running`, `rebooting`, `stopping`, `stopped`, `shutting-down`, `terminated`, and `error`.

- `POST /instances` answers `200` even when the launch failed: check `instance.status != "error"` and read `status_message`.
- `stop` works from `running`/`pending`; `start` from `stopped`/`error`; `resize` only from `stopped`.
- Spot instances are one-time spot requests: they can be reclaimed, and they cannot be stopped and started again. Terminate them.
- If the home region has no vCPU capacity left, the service may launch in `us-east-1` instead. It then sets `region` and says so in `status_message`.

## Real-world Patterns

### 1. Polling for Running Status

```python
import os
import time
import requests

API = "https://apis.fotohub.app/compute/v1"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

catalog = requests.get(f"{API}/catalog", headers=HEADERS).json()["machines"]
machine = next(m for m in catalog if m.get("instance_type") == "t3.medium")

r = requests.post(f"{API}/instances", headers=HEADERS, json={
    "name": "worker-1",
    "catalog_id": machine["id"],
    "max_runtime_hours": 2,
})
r.raise_for_status()
instance = r.json()["instance"]
if instance["status"] == "error":
    raise RuntimeError(instance.get("status_message"))

while instance["status"] != "running" or not instance.get("ip_address"):
    time.sleep(10)
    instance = requests.get(f"{API}/instances/{instance['id']}", headers=HEADERS).json()["instance"]
    if instance["status"] in ("error", "terminated"):
        raise RuntimeError(instance.get("status_message"))

print(instance["ip_address"])
```

### 2. Spot Instance Interruption

A reclaimed spot instance ends up `terminated` (or `shutting-down`). There is no webhook: poll `GET /instances/{id}`, and keep checkpoints outside the machine.

### 3. SSH Automation

```bash
ID=YOUR_INSTANCE_ID
curl -s -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  "https://apis.fotohub.app/compute/v1/instances/$ID/ssh-key" | jq -r .private_key > key.pem
chmod 600 key.pem
ssh -i key.pem ubuntu@YOUR_INSTANCE_IP
```

The login user depends on the image (`ubuntu` on Ubuntu, `admin` on Debian, `rocky` on Rocky Linux). Port 22 must be open in the instance's security group.

## API Endpoints Reference

All paths are relative to `https://apis.fotohub.app/compute/v1`.

### 1. Catalog

| Method | Path | Returns |
|--------|------|---------|
| GET | `/catalog` | `{"machines": [...]}` (`catalog` is a deprecated alias with the same list) |
| GET | `/catalog/{item_id}` | `{"item": {...}}`; `item_id` is a catalog `id` or an instance type |

An entry has `id`, `name`, `instance_type`, `machine_category`, `cpu_count`, `ram_gb`, `vram`, `hourly_rate_usd`, `spot_price_usd`.

### 2. Instances (Core CRUD)

| Method | Path | Body / result |
|--------|------|---------------|
| GET | `/instances` | `{"instances": [...]}`, terminated ones excluded |
| GET | `/instances/eligibility` | see [Billing](#billing-wallet) |
| POST | `/instances/estimate` | `{catalog_id, root_volume_type?, root_volume_size_gb?, additional_volume_size_gb?, spot_instance?, max_runtime_hours?}` → `{"estimate": {total_per_hour, total_per_day, total_per_month, estimated_session, ...}}` |
| POST | `/instances` | see below → `{"instance": {...}}` |
| GET | `/instances/{id}` | `{"instance": {...}}` |
| GET | `/instances/{id}/full` | the same plus live EC2 fields (`vpc_id`, `subnet_id`, `public_dns`, `tags`, ...) |
| POST | `/instances/{id}/start`, `/stop`, `/reboot`, `/terminate` | `{"success": true}` |
| POST | `/instances/{id}/resize` | `{"instance_type": "m5.xlarge"}`; the instance must be stopped |

The instance object can contain the generated private SSH key: do not log it.

`POST /instances` fields:

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `name` | string | required | |
| `catalog_id` | string | required | the `id` of a `GET /catalog` entry (not the instance type) |
| `region` | string | `eu-central-1` | |
| `availability_zone` | string | first zone of the region | |
| `os_image` | string | `ubuntu-2204-lts` | |
| `root_volume_type` / `root_volume_size_gb` | string / int | `gp3` / 50 | |
| `additional_volumes` | array | `[]` | `{size_gb, type?, device?, iops?}` |
| `spot_instance` | bool | `false` | |
| `max_runtime_hours` | int | 24 | 1-720 |
| `install_presets` | array | `[]` | see [`GET /scripts`](#_6-remote-scripts) |
| `startup_script` | string | `""` | bash, run at first boot after the presets |
| `ssh_key_name` | string | `""` | an existing key pair name; empty creates a new key |
| `labels` | object | `{}` | |

```bash
curl -X POST https://apis.fotohub.app/compute/v1/instances \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "gpu-worker", "catalog_id": "CATALOG_ID", "root_volume_size_gb": 100, "max_runtime_hours": 4, "install_presets": ["docker"]}'
```

```typescript
const API = "https://apis.fotohub.app/compute/v1";
const headers = {
  Authorization: `Bearer ${process.env.FOTOHUB_API_KEY}`,
  "Content-Type": "application/json",
};

const { machines } = await (await fetch(`${API}/catalog`, { headers })).json();
const machine = machines.find((m: any) => m.instance_type === "g4dn.xlarge");

const res = await fetch(`${API}/instances`, {
  method: "POST",
  headers,
  body: JSON.stringify({ name: "gpu-worker", catalog_id: machine.id }),
});
console.log((await res.json()).instance);
```

### 3. Monitoring

| Method | Path | Result |
|--------|------|--------|
| GET | `/instances/{id}/metrics?period=300&hours=1` | `period` 60-3600 s, `hours` up to 168. Keys such as `CPUUtilization` (`time`, `average`, `maximum`) and `NetworkIn`, `NetworkOut`, `DiskReadBytes`, `DiskWriteBytes` (`time`, `sum`) |
| GET | `/instances/{id}/status-checks` | `instance_status`, `system_status` and check details |
| GET | `/instances/{id}/insights` | `suggestions` and `warnings` |
| GET | `/instances/{id}/logs?lines=100` | `{"logs": [...]}` from the serial console (up to 5000 lines) |
| GET | `/instances/{id}/console-output` | `{"output": "..."}` |

GPU utilisation is not part of the metrics; run `nvidia-smi` on the machine.

Alarms watch one metric of one instance. They only change state (`GET /alarms`); they send no notification and run no action.

| Method | Path | Body / result |
|--------|------|---------------|
| POST | `/alarms` | `{instance_id, metric, threshold, comparison, statistic, period, evaluation_periods}` |
| GET | `/alarms` | `{"alarms": [...]}` |
| DELETE | `/alarms/{alarm_name}` | |

`metric`: `CPUUtilization` (default), `NetworkIn`, `NetworkOut`, `DiskReadOps`, `DiskWriteOps`, `StatusCheckFailed`. `comparison`: `GreaterThanThreshold` (default), `LessThanThreshold`, `GreaterThanOrEqualToThreshold`, `LessThanOrEqualToThreshold`. `statistic`: `Average` (default), `Sum`, `Maximum`, `Minimum`, `SampleCount`.

### 4. SSH & Access

| Method | Path | Result |
|--------|------|--------|
| GET | `/instances/{id}/ssh-key` | `{key_name, private_key, filename}` |
| POST | `/instances/{id}/ssh-key/regenerate` | a new key pair. It is **not** installed on the existing machine: add it to `~/.ssh/authorized_keys` yourself |

### 5. Networking

| Method | Path | Body / result |
|--------|------|---------------|
| GET | `/instances/{id}/network` | `{"interfaces": [...]}` |
| POST / DELETE | `/instances/{id}/elastic-ip` | allocate (`{public_ip, allocation_id}`) or release a static IP |
| GET | `/instances/{id}/security-groups` | `{"security_groups": [...]}` with inbound and outbound rules |
| POST / DELETE | `/instances/{id}/security-rules` | `{protocol: "tcp"\|"udp"\|"icmp"\|"-1", port` or `from_port`+`to_port, cidr, description, direction: "inbound"\|"outbound"}` |
| POST / DELETE | `/instances/{id}/domain` | `{"subdomain": "my-app"}` → `my-app.compute.fotohub.app` (`{domain, ip, ttl, dns_active, note}`) |

A security group can be shared by several instances, so open ports only to the addresses that need them (`cidr`), not to `0.0.0.0/0`.

### 6. Remote Scripts

| Method | Path | Body / result |
|--------|------|---------------|
| GET | `/scripts` | the presets: `docker`, `nodejs`, `python-ml`, `nginx-certbot`, `fotohub-worker`, `postgres`, `redis`, `monitoring` |
| POST | `/instances/{id}/run-script` | `{"script": "..."}` or `{"preset": "docker"}` → `{command_id, status}` |
| GET | `/instances/{id}/script-result/{command_id}` | `{status, stdout, stderr, exit_code}` |

`run-script` needs the AWS SSM agent to be registered on a running instance. When it is not, the call answers `500`; use SSH or `startup_script` instead.

### 7. Snapshots & Images

| Method | Path | Body / result |
|--------|------|---------------|
| POST | `/instances/{id}/snapshot` | `{"description"?}` → `{snapshot_id, volume_id, state, started}`; one volume of the instance |
| GET | `/snapshots` | `{"snapshots": [...]}` |
| POST | `/snapshots/{snapshot_id}/restore` | `{instance_id, device?}`: a new `gp3` volume attached to that instance |
| DELETE | `/snapshots/{snapshot_id}` | |
| POST | `/instances/{id}/image` | `{name, description?}` → `{image_id, name}` |
| GET | `/images` | `{"images": [...]}` |
| DELETE | `/images/{image_id}` | |

`POST /instances` cannot boot a custom image; `os_image` takes only the values above. Snapshots and images are listed for the home region.

### 8. Tags

| Method | Path | Body |
|--------|------|------|
| GET | `/instances/{id}/tags` | |
| PUT | `/instances/{id}/tags` | `{"tags": {"env": "dev"}}` |
| DELETE | `/instances/{id}/tags` | `{"keys": ["env"]}` |

Keys starting with `fotohub:` are reserved and ignored.

### 9. Volumes

| Method | Path | Body / result |
|--------|------|---------------|
| GET | `/instances/{id}/volumes` | `{"volumes": [{id, type, size_gb, device, state, iops, throughput, encrypted}]}` |
| POST | `/instances/{id}/volumes` | `{size_gb, type?, device?, iops?}` (`size_gb` 1-4096, `iops` 100-64000, `device` default `/dev/sdf`) → `{volume_id, device}` |
| PUT | `/instances/{id}/volumes/{volume_id}` | `{size_gb?, iops?, type?}` |
| DELETE | `/instances/{id}/volumes/{volume_id}` | detach |

Detaching keeps the disk, and this API has no call to delete or re-attach a detached disk. Snapshot what you need, and prefer disks you create together with the instance, which are deleted when it is terminated.

### 10. Infrastructure (AWS Sub-routes)

Load balancers (`/load-balancers`), target groups (`/target-groups`, `/target-groups/register`, `/target-groups/deregister`), Auto Scaling groups (`/auto-scaling`) and `/subnets` are described in [Load Balancing & Auto Scaling](/compute/load-balancing-autoscaling), including what they cannot do yet.

### 11. DNS

Host your own domain's zone. Point the domain's NS records at the returned `nameservers`.

| Method | Path | Body |
|--------|------|------|
| GET / POST | `/dns/zones` | `{"domain": "example.com", "comment"?}` |
| GET / DELETE | `/dns/zones/{zone_id}` | |
| POST | `/dns/zones/{zone_id}/verify` | checks delegation |
| GET / POST / DELETE | `/dns/zones/{zone_id}/records` | `{name, type, values: [...], ttl}`; types `A`, `AAAA`, `CNAME`, `MX`, `TXT`, `SRV`, `NS`, `CAA`, `PTR`; `ttl` 60-86400. For `DELETE` send the full name and the current values |
| POST | `/dns/zones/{zone_id}/point-to-instance` | `{instance_id, subdomain?}` |
| POST | `/dns/zones/{zone_id}/setup-email` | `{"provider": "google" \| "outlook" \| "proton"}` |

`{zone_id}` is the `id` of the zone object. See [Networking & DNS](/compute/networking-dns).

### 12. Costs

Use `POST /instances/estimate` before launching and [usage and billing](/api/billing) for what was charged.

### 13. Sandbox (Firecracker microVM)

There is no public sandbox endpoint under `/compute/v1`. To run code in a sandbox, add a `code.python` node to an agent workflow: [Sandboxes](/compute/agent-sandboxes).
