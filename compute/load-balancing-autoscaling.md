# Load Balancing & Auto Scaling

::: warning Switched off since 1 January 2027
The calls for load balancers, target groups, Auto Scaling groups, security groups, VPCs and subnets are switched off. They answer `403`
with `This part of the Compute API is switched off.` Instances, disks, snapshots, DNS and alarms work as before.
:::

Balance and scale with your own instances instead, as shown below.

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
