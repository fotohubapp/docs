# LoRA Fine-Tuning on GPU Instances

FOTOhub has no managed fine-tuning API. You can train LoRA adapters yourself on a GPU instance with open-source tools.

## Choose a machine

`g5.xlarge` (NVIDIA A10G, 24 GB) suits image-model LoRAs and small language-model LoRAs. `g4dn.xlarge` (T4, 16 GB) is cheaper and tighter on memory. Use 200 GB of disk or more.

Set `max_runtime_hours` high enough for the run: the instance is stopped when it is reached (default 24 hours).

## Prepare the machine

Create the instance ([how](/compute/gpu-rental#launch-a-gpu-instance)), connect over SSH and install the driver if `nvidia-smi` is missing.

```bash
sudo apt-get update && sudo apt-get install -y git python3-venv tmux
python3 -m venv ~/train && source ~/train/bin/activate
pip install torch torchvision accelerate transformers peft bitsandbytes datasets
pip install git+https://github.com/huggingface/diffusers
git clone https://github.com/huggingface/diffusers
pip install -r diffusers/examples/dreambooth/requirements_sdxl.txt
```

## Upload your dataset

```bash
scp -i key.pem -r ./dataset ubuntu@YOUR_INSTANCE_IP:~/dataset
```

## Train an SDXL LoRA

Run inside `tmux` so a dropped SSH connection does not stop training:

```bash
accelerate launch diffusers/examples/dreambooth/train_dreambooth_lora_sdxl.py \
  --pretrained_model_name_or_path="stabilityai/stable-diffusion-xl-base-1.0" \
  --instance_data_dir=$HOME/dataset \
  --instance_prompt="a photo of sks product" \
  --output_dir=$HOME/output \
  --resolution=1024 \
  --train_batch_size=1 \
  --gradient_checkpointing \
  --mixed_precision="fp16" \
  --max_train_steps=1000 \
  --checkpointing_steps=200
```

Adjust the steps to your dataset. Check the licence of the base model and your rights to the training images.

## Save the result

```bash
scp -i key.pem -r ubuntu@YOUR_INSTANCE_IP:~/output ./output
```

On spot instances, copy checkpoints off the machine while training runs, because the machine can be reclaimed. Then terminate the instance.
