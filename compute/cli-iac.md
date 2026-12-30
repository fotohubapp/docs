# Automating Compute: HTTP API, Ansible & GitHub Actions

Manage FOTOhub Compute programmatically. There is no dedicated CLI, Terraform provider, or Pulumi
package for this — everything below drives the same raw HTTP API directly (via `curl`, plain
`requests`/`httpx` in Python, Ansible's `uri` module, or a GitHub Actions step).

---

## Architecture Overview

```mermaid
graph TD
    A[curl / shell scripts] -->|HTTP| E["https://apis.fotohub.app/compute/v1"]
    D[Python requests/httpx] -->|HTTP| E
    F[Ansible uri module] -->|HTTP| E
    G[GitHub Actions] -->|HTTP| E
    E --> H[AWS EC2]
```

---

## 1. Fundamentals

### Base URL & Authentication

All programmatic access uses the central FOTOhub API.

:::tip API Base URL
**Base URL:** `https://apis.fotohub.app/compute/v1`
:::

Authentication is performed via Bearer tokens.

```bash
export FOTOHUB_API_KEY="YOUR_API_KEY"
```

The default region is `eu-central-1` (Frankfurt). Instances are paid from the prepaid USD wallet.

`catalog_id` is the `id` of an entry from `GET /catalog`, not the instance type, so every example below looks it up first. Prices come from the same call (`hourly_rate_usd`, `spot_price_usd`); see [the price table](/api/cloud-computing#available-instance-types-catalog-partial).

---

## 2. FOTOhub Command-Line Interface (CLI)

Install the CLI from npm:

```bash
npm install -g fotohubapp-cli
```

:::warning No compute subcommands
The `fotohub` CLI does not have `compute`, `instance`, or
`sandbox` subcommands. Its commands are `auth`, `billing`, `chat`, `completion`, `config`, `generate`,
`mcp`, `models`, `status`, `storage` and `workflow`. To create or manage instances, use the HTTP API.
:::

### Scripting the API from the Shell

Without a dedicated CLI, the common pattern is a thin shell wrapper around `curl`:

```bash
#!/bin/bash
# fh-compute.sh — minimal wrapper around the compute API
API="https://apis.fotohub.app/compute/v1"
AUTH="Authorization: Bearer $FOTOHUB_API_KEY"

case "$1" in
  catalog)   curl -s -H "$AUTH" "$API/catalog" | jq .;;
  list)      curl -s -H "$AUTH" "$API/instances" | jq .;;
  launch)    ID=$(curl -s -H "$AUTH" "$API/catalog" \
                 | jq -r --arg t "${3:-g5.xlarge}" '.machines[] | select(.instance_type==$t) | .id')
             curl -s -X POST -H "$AUTH" -H "Content-Type: application/json" \
               -d "{\"name\":\"$2\",\"catalog_id\":\"$ID\",\"spot_instance\":true}" \
               "$API/instances" | jq .;;
  stop)      curl -s -X POST -H "$AUTH" "$API/instances/$2/stop" | jq .;;
  terminate) curl -s -X POST -H "$AUTH" "$API/instances/$2/terminate" | jq .;;
  *) echo "Usage: $0 {catalog|list|launch <name> [type]|stop <id>|terminate <id>}"; exit 1;;
esac
```

---

## 3. Terraform / Pulumi — Not Available

There is no official FOTOhub Terraform provider and no Pulumi package.

If you want compute provisioning under IaC today, the practical options are:
- A `null_resource` / `local-exec` provisioner (Terraform) or `local.Command` (Pulumi) that shells
  out to `curl` against the API (`POST /compute/v1/instances`, etc. — see [GPU Rental](/compute/gpu-rental)).
- Terraform's generic `http` provider (`data "http" "instance"`) for read-only calls; it doesn't
  support the full CRUD lifecycle a real provider would.
- Drive it from a script (Python/Bash) outside of Terraform/Pulumi entirely and treat compute
  instances as an external dependency your IaC just waits on.

## 4. Python HTTP Client

The `fotohub` Python package has no compute methods, so use `requests` or `httpx`.

### Full Autoscaling Render Farm Example

```python
import os
import time
import logging
from typing import List, Dict, Any

import requests

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')
logger = logging.getLogger(__name__)

API_BASE = "https://apis.fotohub.app/compute/v1"
FOTOHUB_API_KEY = os.environ.get("FOTOHUB_API_KEY")
if not FOTOHUB_API_KEY:
    raise ValueError("FOTOHUB_API_KEY environment variable is required.")
HEADERS = {"Authorization": f"Bearer {FOTOHUB_API_KEY}", "Content-Type": "application/json"}


def catalog_id(instance_type: str) -> str:
    res = requests.get(f"{API_BASE}/catalog", headers=HEADERS)
    res.raise_for_status()
    return next(m["id"] for m in res.json()["machines"] if m.get("instance_type") == instance_type)


class RenderFarmAutoscaler:
    def __init__(self, cluster_prefix: str, target_queue_size: int = 10):
        self.cluster_prefix = cluster_prefix
        self.target_queue_size = target_queue_size
        logger.info(f"Initialized Autoscaler for {cluster_prefix}")

    def get_queue_depth(self) -> int:
        """Simulate fetching SQS or Redis queue depth"""
        # In a real scenario, you would query your queue here
        return 45

    def get_active_workers(self) -> List[Dict[str, Any]]:
        """Fetch currently running FOTOhub instances matching the prefix"""
        res = requests.get(f"{API_BASE}/instances", headers=HEADERS)
        res.raise_for_status()
        all_instances = res.json().get("instances", [])
        return [
            i for i in all_instances
            if i["name"].startswith(self.cluster_prefix)
            and i["status"] in ("running", "pending", "provisioning")
        ]

    def scale_up(self, count: int) -> None:
        """Provision new Spot instances to handle load"""
        logger.info(f"Scaling UP: Requesting {count} new G4dn.xlarge (T4 16GB) Spot instances...")
        for idx in range(count):
            instance_name = f"{self.cluster_prefix}-worker-{int(time.time())}-{idx}"
            try:
                res = requests.post(f"{API_BASE}/instances", headers=HEADERS, json={
                    "name": instance_name,
                    "catalog_id": catalog_id("g4dn.xlarge"),
                    "spot_instance": True,
                    "root_volume_size_gb": 100,
                    "root_volume_type": "gp3",
                    "install_presets": ["docker"],
                    "labels": {"workload": "rendering", "auto_scaled": "true"},
                })
                res.raise_for_status()
                instance = res.json()["instance"]
                if instance["status"] == "error":
                    raise RuntimeError(instance.get("status_message"))
                logger.info(f"Successfully requested instance: {instance_name}")
            except Exception as e:
                logger.error(f"Failed to launch instance {instance_name}: {e}")

    def scale_down(self, instances_to_terminate: List[Dict[str, Any]]) -> None:
        """Terminate idle instances to save costs"""
        logger.info(f"Scaling DOWN: Terminating {len(instances_to_terminate)} instances...")
        for instance in instances_to_terminate:
            try:
                res = requests.post(
                    f"{API_BASE}/instances/{instance['id']}/terminate", headers=HEADERS
                )
                res.raise_for_status()
                logger.info(f"Terminated instance: {instance['name']}")
            except Exception as e:
                logger.error(f"Failed to terminate instance {instance['id']}: {e}")

    def reconcile(self) -> None:
        """Main evaluation loop for the autoscaler"""
        queue_depth = self.get_queue_depth()
        active_workers = self.get_active_workers()
        worker_count = len(active_workers)

        logger.info(f"Queue Depth: {queue_depth} | Active Workers: {worker_count}")

        # Simple heuristic: 1 worker per 10 items in queue
        desired_capacity = min((queue_depth // self.target_queue_size) + 1, 5)  # 5 instances per user

        if worker_count < desired_capacity:
            self.scale_up(desired_capacity - worker_count)
        elif worker_count > desired_capacity:
            excess = worker_count - desired_capacity
            self.scale_down(active_workers[:excess])
        else:
            logger.info("Capacity matches demand. No scaling action required.")


if __name__ == "__main__":
    autoscaler = RenderFarmAutoscaler(cluster_prefix="blender-farm")
    try:
        while True:
            autoscaler.reconcile()
            time.sleep(60)  # Evaluate every 60 seconds
    except KeyboardInterrupt:
        logger.info("Autoscaler stopped by user.")
```

---

## 5. GitHub Actions Workflow

Create an instance, run your tests over SSH, then terminate it. (`run-script` also exists, but it only works when the machine's AWS SSM agent is registered, so SSH is the reliable way.)

Create this file at `.github/workflows/fotohub-ci-cd.yml`:

```yaml
name: FOTOhub GPU CI/CD Pipeline

on:
  push:
    branches: [ "main" ]
  pull_request:
    branches: [ "main" ]

env:
  FOTOHUB_API_KEY: ${{ secrets.FOTOHUB_API_KEY }}
  API: https://apis.fotohub.app/compute/v1

jobs:
  gpu-integration-test:
    name: Run GPU Tests on a FOTOhub Instance
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Create a spot g4dn.xlarge test instance
        run: |
          AUTH="Authorization: Bearer $FOTOHUB_API_KEY"
          CATALOG_ID=$(curl -s -H "$AUTH" "$API/catalog" \
            | jq -r '.machines[] | select(.instance_type=="g4dn.xlarge") | .id')
          INSTANCE_ID=$(curl -s -X POST -H "$AUTH" -H "Content-Type: application/json" \
            -d "{\"name\":\"ci-test-${{ github.run_id }}\",\"catalog_id\":\"$CATALOG_ID\",\"spot_instance\":true,\"max_runtime_hours\":1}" \
            "$API/instances" | jq -r '.instance.id')
          echo "INSTANCE_ID=$INSTANCE_ID" >> "$GITHUB_ENV"

      - name: Wait, then run the tests over SSH
        run: |
          AUTH="Authorization: Bearer $FOTOHUB_API_KEY"
          for i in $(seq 1 60); do
            curl -s -H "$AUTH" "$API/instances/$INSTANCE_ID" > instance.json
            [ "$(jq -r .instance.status instance.json)" = "running" ] && break
            sleep 10
          done
          IP=$(jq -r .instance.ip_address instance.json)
          curl -s -H "$AUTH" "$API/instances/$INSTANCE_ID/ssh-key" | jq -r .private_key > key.pem
          chmod 600 key.pem
          until ssh -i key.pem -o StrictHostKeyChecking=accept-new -o ConnectTimeout=5 ubuntu@$IP true; do sleep 10; done
          scp -i key.pem -r tests ubuntu@$IP:~/tests
          ssh -i key.pem ubuntu@$IP "sudo apt-get update && sudo apt-get install -y python3-pytest && python3 -m pytest tests/"

      - name: Always terminate the test instance
        if: always()
        run: |
          curl -s -X POST -H "Authorization: Bearer $FOTOHUB_API_KEY" \
            "$API/instances/$INSTANCE_ID/terminate"
```

---

## 6. Configuration Management with Ansible

If you prefer mutable infrastructure and configuration management, you can use Ansible to provision and configure FOTOhub instances. Below is an Ansible playbook that uses the `uri` module to interact with the API, creates a new instance, waits for SSH, and configures it.

```yaml
---
- name: Provision and Configure FOTOhub G5.xlarge Node
  hosts: localhost
  gather_facts: false
  vars:
    fotohub_api_url: "https://apis.fotohub.app/compute/v1"
    fotohub_api_key: "{{ lookup('env', 'FOTOHUB_API_KEY') }}"
    instance_name: "ansible-cuda-node"
    region: "eu-central-1"

  tasks:
    - name: Ensure API key is present
      fail:
        msg: "FOTOHUB_API_KEY environment variable is required."
      when: fotohub_api_key == ""

    - name: Read the catalog
      uri:
        url: "{{ fotohub_api_url }}/catalog"
        headers:
          Authorization: "Bearer {{ fotohub_api_key }}"
      register: catalog

    - name: Provision FOTOhub Instance via API
      uri:
        url: "{{ fotohub_api_url }}/instances"
        method: POST
        headers:
          Authorization: "Bearer {{ fotohub_api_key }}"
          Content-Type: "application/json"
        body_format: json
        body:
          name: "{{ instance_name }}"
          catalog_id: "{{ (catalog.json.machines | selectattr('instance_type', 'eq', 'g5.xlarge') | first).id }}"
          spot_instance: true
          root_volume_size_gb: 250
          install_presets:
            - docker
      register: create_response

    - name: Extract Instance Details
      set_fact:
        instance_id: "{{ create_response.json.instance.id }}"

    - name: Wait for Instance to become RUNNING
      uri:
        url: "{{ fotohub_api_url }}/instances/{{ instance_id }}"
        method: GET
        headers:
          Authorization: "Bearer {{ fotohub_api_key }}"
      register: status_response
      until: status_response.json.instance.status == 'running' and status_response.json.instance.ip_address
      retries: 30
      delay: 10

    - name: Fetch the SSH key
      uri:
        url: "{{ fotohub_api_url }}/instances/{{ instance_id }}/ssh-key"
        headers:
          Authorization: "Bearer {{ fotohub_api_key }}"
      register: ssh_key
      no_log: true

    - name: Save the SSH key
      copy:
        content: "{{ ssh_key.json.private_key }}"
        dest: "{{ playbook_dir }}/fotohub.pem"
        mode: "0600"
      no_log: true

    - name: Add new host to dynamic inventory
      add_host:
        name: "{{ status_response.json.instance.ip_address }}"
        groups: fotohub_gpu_nodes
        ansible_user: ubuntu
        ansible_ssh_common_args: '-o StrictHostKeyChecking=no'
        ansible_ssh_private_key_file: "{{ playbook_dir }}/fotohub.pem"

- name: Configure FOTOhub GPU Node
  hosts: fotohub_gpu_nodes
  become: yes
  gather_facts: yes
  
  tasks:
    - name: Wait for SSH
      wait_for_connection:
        timeout: 300

    - name: Update apt cache
      apt:
        update_cache: yes
        cache_valid_time: 3600

    - name: Install essential packages
      apt:
        name:
          - htop
          - git
          - tmux
        state: present

    - name: Check the NVIDIA driver (install it first if this fails)
      command: nvidia-smi
      register: nvidia_smi_output
      changed_when: false

    - name: Display NVIDIA status
      debug:
        msg: "{{ nvidia_smi_output.stdout_lines }}"

    - name: Create working directory
      file:
        path: /opt/ml_workspace
        state: directory
        owner: ubuntu
        group: ubuntu
        mode: '0755'
```

---

## 7. Complete Utility Makefile

A `Makefile` wrapping raw `curl` calls to the real API for local development — there is no CLI compute
command or Terraform provider to wrap (see sections 2 and 3).

```makefile
# FOTOhub Development Makefile
API := https://apis.fotohub.app/compute/v1
AUTH := Authorization: Bearer $(FOTOHUB_API_KEY)

.PHONY: help catalog launch list terminate

help: ## Show this help message
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

catalog: ## View the current GPU catalog and spot pricing in USD
	curl -s -H "$(AUTH)" "$(API)/catalog" | jq .

launch: ## Launch a default G5.xlarge spot instance named dev-sandbox
	@ID=$$(curl -s -H "$(AUTH)" "$(API)/catalog" | jq -r '.machines[] | select(.instance_type=="g5.xlarge") | .id'); \
	curl -s -X POST -H "$(AUTH)" -H "Content-Type: application/json" \
	  -d "{\"name\":\"dev-sandbox\",\"catalog_id\":\"$$ID\",\"spot_instance\":true,\"root_volume_size_gb\":100,\"install_presets\":[\"docker\"]}" \
	  "$(API)/instances" | jq .

list: ## List all running instances
	curl -s -H "$(AUTH)" "$(API)/instances" | jq .

terminate: ## Destroy the dev-sandbox instance entirely
	@ID=$$(curl -s -H "$(AUTH)" "$(API)/instances" | jq -r '.instances[] | select(.name=="dev-sandbox") | .id'); \
	curl -s -X POST -H "$(AUTH)" "$(API)/instances/$$ID/terminate" | jq .
```

Spot instances cannot be stopped, only terminated. Terminate what you no longer need.
