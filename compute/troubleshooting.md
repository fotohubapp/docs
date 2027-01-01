# Compute Troubleshooting

API errors come back as `{"detail": "..."}`.

## API errors

| Status / message | Cause | What to do |
|------------------|-------|------------|
| `401 Missing authorization header` / `Invalid or revoked API key` | no key, wrong or expired key | send `Authorization: Bearer <key>` |
| `403 Cloud computing requires a prepaid USD wallet balance...` | wallet below $0.50 | top up; check `GET /instances/eligibility` |
| `402 Insufficient USD wallet balance` | less than one hour of the chosen machine | top up or pick a smaller machine |
| `429 Maximum 5 instances per user` | instance limit | terminate an instance |
| `429 Rate limit exceeded (...)` | 120 reads or 30 writes per minute | slow down, poll every few seconds |
| `404 Catalog item not found` or a server error on create | `catalog_id` is not the `id` of a catalog entry | read `GET /catalog` and use `id`, not the instance type |
| `400 No AMI for <image> in <region>` | image not offered in that region | see [OS images](/api/cloud-computing#os-images) |
| `400 Cannot stop instance in state: ...` | wrong state for the action | read `status` first |
| `400 Instance must be stopped to resize` | resize on a running machine | stop, wait for `stopped`, resize |
| `500 Script execution service unavailable` | SSM agent not registered | use SSH |

```bash
curl -H "Authorization: Bearer $FOTOHUB_API_KEY" https://apis.fotohub.app/compute/v1/instances/eligibility
```

## The instance is in `error`

`POST /instances` answers `200` even when the launch fails. Read `status_message`:

- vCPU limit reached: try again later, another size, or `"region": "us-east-1"`.
- Spot capacity not available: use on-demand or another size.

```bash
curl -H "Authorization: Bearer $FOTOHUB_API_KEY" https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID
```

## I cannot connect over SSH

1. Wait for `status: "running"` and a non-empty `ip_address`; the SSH service needs another minute.
2. Fetch the key from `GET /instances/{id}/ssh-key` and `chmod 600` it.
3. Use the right user: `ubuntu`, `admin` (Debian) or `rocky`.
4. Open port 22 for your address with `POST /instances/{id}/security-rules`.
5. Read the boot log: `GET /instances/{id}/console-output`.

A regenerated SSH key is not installed on the existing machine.

## The instance stopped by itself

Read `status_message`. The usual causes are `max_runtime_hours` reached and an empty wallet. A `terminated` spot instance was probably reclaimed.

## `nvidia-smi: command not found`

The OS images are stock images. On Ubuntu: `sudo apt-get update && sudo apt-get install -y nvidia-driver-535 && sudo reboot`.

## My startup script did nothing

Check `sudo cat /var/log/cloud-init-output.log`. Scripts run with `set -e`, so one failing command stops the rest. If the script did not run at all, run it over SSH.

## Disk full

Grow the volume with `PUT /instances/{id}/volumes/{volume_id}` (`{"size_gb": 200}`), then on the machine run `sudo growpart /dev/nvme0n1 1 && sudo resize2fs /dev/nvme0n1p1` (check device names with `lsblk`).

## My load balancer does not answer

The load balancer calls are switched off since 1 January 2027. Run a reverse proxy on an instance: [Load balancing](/compute/load-balancing-autoscaling).
