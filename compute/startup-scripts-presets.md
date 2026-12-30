# Startup Scripts & Presets

Run setup commands when an instance first boots.

- `install_presets`: names of built-in scripts, run in the order given.
- `startup_script`: your own bash, run after the presets.

The parts are joined into one bash script with `set -e`, so the first failing command stops the rest.

::: warning Check that it ran
After the first boot, look at `sudo cat /var/log/cloud-init-output.log` and confirm your software is there. If the script did not run, copy it to the machine and run it over SSH.
:::

## Built-in presets

| Preset | Installs |
|--------|----------|
| `docker` | Docker Engine, Buildx and Compose; adds `ubuntu` to the `docker` group |
| `nodejs` | Node.js 20, pm2, yarn, pnpm |
| `python-ml` | pip, venv, git, the **CPU** build of PyTorch, NumPy, pandas, scikit-learn, matplotlib, Jupyter, FastAPI, uvicorn |
| `nginx-certbot` | nginx and Certbot |
| `fotohub-worker` | the `fotohub` Python package, Celery, Redis client, Docker, and a stub `/opt/fotohub-worker/worker.py` |
| `postgres` | PostgreSQL with a `ubuntu` superuser |
| `redis` | Redis listening on all interfaces, **without a password** |
| `monitoring` | Prometheus `node_exporter` |

They use `apt-get`, so they are meant for Ubuntu or Debian. There is no preset for NVIDIA drivers, vLLM or ComfyUI.

If you use `redis` or `postgres`, do not open their ports to the internet, and set authentication yourself.

The list is also available from the API:

```bash
curl https://apis.fotohub.app/compute/v1/scripts -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

## At creation

```bash
curl -X POST https://apis.fotohub.app/compute/v1/instances \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "api-box",
    "catalog_id": "CATALOG_ID",
    "install_presets": ["docker", "nginx-certbot"],
    "startup_script": "docker run -d --restart always -p 127.0.0.1:8080:80 nginx:alpine"
  }'
```

`catalog_id` is the `id` from `GET /compute/v1/catalog`. Keep the combined script small: EC2 limits user data to 16 KB.

## On a running instance

Over SSH (works everywhere):

```bash
scp -i key.pem setup.sh ubuntu@YOUR_INSTANCE_IP:~/
ssh -i key.pem ubuntu@YOUR_INSTANCE_IP "sudo bash setup.sh"
```

Or through the API, when the machine's AWS SSM agent is registered (otherwise it answers `500`):

```bash
curl -X POST https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID/run-script \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" -H "Content-Type: application/json" \
  -d '{"preset": "docker"}'

curl https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID/script-result/YOUR_COMMAND_ID \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

## Example: GPU drivers

```bash
#!/bin/bash
# Ubuntu 22.04 on g4dn or g5
apt-get update
apt-get install -y nvidia-driver-535 python3-venv
reboot
```

## Do not put secrets in scripts

User data can be read from inside the machine. Copy API keys over SSH after boot instead.
