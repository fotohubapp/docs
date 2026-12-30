# Load Balancing & Auto Scaling

The Compute API exposes a subset of AWS load balancing and Auto Scaling. Read the limits first.

::: warning What is missing
- There is **no call to create a listener**. A load balancer created here has a DNS name but does not forward traffic. For working load balancing, run a reverse proxy (nginx, Caddy, HAProxy) on one of your instances.
- Machines started by an Auto Scaling group are not listed by `GET /instances` and cannot be managed with the instance calls.
- Alarms do not trigger scaling.
:::

## Reverse Proxy on an Instance

Create an instance with the `nginx-certbot` [preset](/compute/startup-scripts-presets), open ports 80 and 443 to it, and point nginx at the private addresses of your workers (`private_ip` in the instance object):

```nginx
upstream workers {
    least_conn;
    server 10.0.1.11:8000;
    server 10.0.1.12:8000;
}

server {
    listen 80;
    location / {
        proxy_pass http://workers;
    }
}
```

## Scale from Your Own Script

Creating and terminating instances through the API is enough for a simple autoscaler (at most 5 instances per user):

```python
import os
import requests

API = "https://apis.fotohub.app/compute/v1"
HEADERS = {"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"}

def scale(catalog_id: str, wanted: int, prefix: str = "worker-"):
    instances = requests.get(f"{API}/instances", headers=HEADERS).json()["instances"]
    workers = [i for i in instances if i["name"].startswith(prefix) and i["status"] != "error"]

    for n in range(len(workers), wanted):
        requests.post(f"{API}/instances", headers=HEADERS, json={
            "name": f"{prefix}{n}",
            "catalog_id": catalog_id,
            "max_runtime_hours": 4,
        }).raise_for_status()

    for extra in workers[wanted:]:
        requests.post(f"{API}/instances/{extra['id']}/terminate", headers=HEADERS).raise_for_status()
```

## Metrics and Alarms

```bash
AUTH="Authorization: Bearer $FOTOHUB_API_KEY"
API=https://apis.fotohub.app/compute/v1

curl -H "$AUTH" "$API/instances/YOUR_INSTANCE_ID/metrics?period=300&hours=3"

curl -X POST $API/alarms -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"instance_id": "YOUR_INSTANCE_ID", "metric": "CPUUtilization", "threshold": 80, "period": 300, "evaluation_periods": 2}'

curl -H "$AUTH" $API/alarms
```

An alarm only has a state. Poll `GET /alarms` and act on it yourself.

## Load Balancer, Target Group and Auto Scaling Calls

| Method | Path | Body |
|--------|------|------|
| GET | `/subnets` | - |
| POST | `/load-balancers` | `{name, subnets: [at least two], security_groups?, type?, scheme?}` |
| GET / DELETE | `/load-balancers` | delete with `{"arn": "..."}` |
| POST | `/target-groups` | `{name, vpc_id, protocol?, port?, target_type?, health_check_path?, health_check_interval?}` |
| POST | `/target-groups/register` | `{target_group_arn, instance_ids, port?}`; `instance_ids` are the EC2 ids (`ec2_instance_id`) |
| POST | `/target-groups/deregister` | `{target_group_arn, instance_ids}` |
| GET / DELETE | `/target-groups` | delete with `{"arn": "..."}` |
| POST | `/auto-scaling` | `{name, availability_zones: [...], min_size, max_size, desired, instance_type + ami_id` or `launch_template_id, target_group_arns?}` |
| GET | `/auto-scaling` | - |
| PUT / DELETE | `/auto-scaling/{name}` | `{min_size?, max_size?, desired?}` |

At most 5 load balancers and 5 Auto Scaling groups per user, group size at most 20. Always send `name` (and `availability_zones` for a group).
