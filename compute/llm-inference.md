# LLM Inference on GPU Instances

Run an open-weight language model on your own GPU machine with a third-party server such as vLLM. FOTOhub provides the machine; you install and operate the software.

If you only need a language model, use FOTOhub AI through the [chat API](/api/chat-llm) (`POST /v1/ai/chat/completions`): nothing to run, billed per token.

## Choose a machine

| Instance type | GPU memory | On-demand / h |
|---------------|------------|---------------|
| `g4dn.xlarge` (T4) | 16 GB | $0.528 |
| `g5.xlarge` (A10G) | 24 GB | $1.012 |

Each instance has one GPU. A model in 16-bit precision needs about 2 GB of GPU memory per billion parameters plus room for the KV cache, so 24 GB fits models of around 7-8 billion parameters. Larger models need quantisation.

## Set up vLLM

Create a `g5.xlarge` with at least 150 GB of disk ([how](/compute/gpu-rental#launch-a-gpu-instance)), connect over SSH, install the driver if `nvidia-smi` is missing, then:

```bash
sudo apt-get update && sudo apt-get install -y python3-venv
python3 -m venv ~/vllm && source ~/vllm/bin/activate
pip install vllm
vllm serve Qwen/Qwen2.5-7B-Instruct --host 127.0.0.1 --port 8000 --api-key "$VLLM_API_KEY"
```

## Call it through an SSH tunnel

Keep the server on `127.0.0.1` and forward the port, so nothing is exposed to the internet:

```bash
ssh -i key.pem -N -L 8000:127.0.0.1:8000 ubuntu@YOUR_INSTANCE_IP
```

vLLM serves an OpenAI-compatible API:

```python
import os
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:8000/v1", api_key=os.environ["VLLM_API_KEY"])
reply = client.chat.completions.create(
    model="Qwen/Qwen2.5-7B-Instruct",
    messages=[{"role": "user", "content": "Say hello in one sentence."}],
)
print(reply.choices[0].message.content)
```

## Keep it running

Use a systemd service so the server restarts after a reboot, and put TLS and authentication in front of it (for example nginx with the `nginx-certbot` [preset](/compute/startup-scripts-presets)) before you open any port.

## Control cost

Stop the instance when idle and set `max_runtime_hours`. See [Cost optimization](/compute/cost-optimization).
