# EBS Persistent Volumes & Custom AMIs

Extra disks, snapshots, machine images and tags for your instances. Base URL: `https://apis.fotohub.app/compute/v1`.

```bash
export FOTOHUB_API_KEY="YOUR_API_KEY"
BASE=https://apis.fotohub.app/compute/v1/instances/YOUR_INSTANCE_ID
AUTH="Authorization: Bearer $FOTOHUB_API_KEY"
```

## Supported EBS Volume Types

| `type` | Use |
|--------|-----|
| `gp3` (default) | general purpose SSD |
| `gp2` | previous-generation SSD |
| `io2`, `io1` | SSD with provisioned IOPS (`iops` 100-64000) |
| `st1` | throughput-optimised HDD |
| `sc1` | cold HDD |

A volume can be 1-4096 GB. The limits of each type are those of AWS EBS. `POST /instances/estimate` shows the disk cost the platform calculates.

## Complete API Reference: EBS Lifecycle

### Disks created with the instance

These are deleted together with the instance when you terminate it.

```bash
curl -X POST https://apis.fotohub.app/compute/v1/instances \
  -H "$AUTH" -H "Content-Type: application/json" \
  -d '{
    "name": "with-data-disk",
    "catalog_id": "CATALOG_ID",
    "root_volume_size_gb": 100,
    "additional_volumes": [{"size_gb": 200, "type": "gp3", "device": "/dev/sdf"}]
  }'
```

### Attach a disk later

```bash
curl -X POST $BASE/volumes -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"size_gb": 200, "type": "gp3", "device": "/dev/sdf"}'
# {"volume_id": "vol-...", "device": "/dev/sdf"}
```

Format and mount it once on the machine. The device may appear under an NVMe name, so check `lsblk` first:

```bash
lsblk
sudo mkfs.ext4 /dev/nvme1n1
sudo mkdir -p /data && sudo mount /dev/nvme1n1 /data
```

### List, resize, detach

```bash
curl -H "$AUTH" $BASE/volumes

curl -X PUT $BASE/volumes/YOUR_VOLUME_ID -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"size_gb": 400}'

curl -X DELETE -H "$AUTH" $BASE/volumes/YOUR_VOLUME_ID
```

After growing a disk, grow the filesystem (`sudo resize2fs /dev/nvme1n1`).

::: warning Detach does not delete
A detached disk stays in existence, and this API has no call to delete it or attach it again. Snapshot data you need first, and prefer disks created with the instance.
:::

## Snapshots

A snapshot copies one volume of the instance.

```bash
curl -X POST $BASE/snapshot -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"description": "before upgrade"}'
# {"snapshot_id": "snap-...", "volume_id": "vol-...", "state": "pending", "started": "..."}

curl -H "$AUTH" https://apis.fotohub.app/compute/v1/snapshots

# restore as a new disk on an instance
curl -X POST https://apis.fotohub.app/compute/v1/snapshots/YOUR_SNAPSHOT_ID/restore \
  -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"instance_id": "YOUR_INSTANCE_ID", "device": "/dev/sdg"}'

curl -X DELETE -H "$AUTH" https://apis.fotohub.app/compute/v1/snapshots/YOUR_SNAPSHOT_ID
```

Snapshots are listed and restored in the home region (`eu-central-1`).

## Custom Machine Images (AMI)

```bash
curl -X POST $BASE/image -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"name": "comfy-base-v1", "description": "drivers and ComfyUI"}'
# {"image_id": "ami-...", "name": "comfy-base-v1"}

curl -H "$AUTH" https://apis.fotohub.app/compute/v1/images
curl -X DELETE -H "$AUTH" https://apis.fotohub.app/compute/v1/images/YOUR_IMAGE_ID
```

The image is taken without rebooting. `POST /instances` cannot start a machine from a custom image; to repeat a setup on new machines, use a [`startup_script`](/compute/startup-scripts-presets).

## Tags

```bash
curl -H "$AUTH" $BASE/tags
curl -X PUT $BASE/tags -H "$AUTH" -H "Content-Type: application/json" -d '{"tags": {"env": "dev"}}'
curl -X DELETE $BASE/tags -H "$AUTH" -H "Content-Type: application/json" -d '{"keys": ["env"]}'
```

Object storage for datasets and outputs is separate from instance disks: see the [Storage API](/api/storage).
