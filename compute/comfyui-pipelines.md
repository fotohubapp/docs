# ComfyUI on GPU Instances

ComfyUI is a third-party tool that you install on your own GPU instance. There is no ComfyUI preset or hosted ComfyUI in FOTOhub.

For image or video generation without running a server, use the [image](/api/image-generation) and [video](/api/video-generation) APIs.

## Install

Use a `g5.xlarge` (24 GB) or `g4dn.xlarge` (16 GB) with at least 200 GB of disk ([how to create one](/compute/gpu-rental#launch-a-gpu-instance)). Install the NVIDIA driver if `nvidia-smi` is missing, then:

```bash
sudo apt-get update && sudo apt-get install -y git python3-venv
git clone https://github.com/comfyanonymous/ComfyUI.git
cd ComfyUI
python3 -m venv venv && source venv/bin/activate
pip install torch torchvision torchaudio
pip install -r requirements.txt
python main.py --listen 127.0.0.1 --port 8188
```

Put model files under `ComfyUI/models/` (checkpoints in `models/checkpoints/`). You are responsible for the licence of each model.

## Open the editor

ComfyUI has no authentication of its own. Do not open port 8188; use a tunnel:

```bash
ssh -i key.pem -N -L 8188:127.0.0.1:8188 ubuntu@YOUR_INSTANCE_IP
```

Then open `http://127.0.0.1:8188` in your browser.

## Queue a workflow from code

Export the graph from the editor in API format, then post it through the tunnel:

```python
import json
import requests

graph = json.load(open("workflow_api.json"))
res = requests.post("http://127.0.0.1:8188/prompt", json={"prompt": graph})
res.raise_for_status()
prompt_id = res.json()["prompt_id"]

history = requests.get(f"http://127.0.0.1:8188/history/{prompt_id}").json()
print(history)
```

## Keep the results

Copy outputs off the machine before you terminate it (`scp`, or upload to [storage](/api/storage)). A custom image of a configured machine can be saved, but new instances cannot boot from it ([details](/compute/volumes-storage#custom-machine-images-ami)), so keep your setup as a script.
