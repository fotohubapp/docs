# Compute Use Cases

Pick the lightest tool that does the job.

| Task | Use |
|------|-----|
| Generate images, video, music, speech or text | the [generation APIs](/api/getting-started); no server |
| Many generation jobs with a quote and an ETA | [Compute Jobs](/api/compute-jobs) |
| Read or convert documents | [OCR and documents](/api/ocr-documents) and [CPU tools](/api/cpu-tools) |
| A small data transform inside an automation | a [`code.python` sandbox](/compute/agent-sandboxes) |
| A multi-step agent, on demand or on a timetable | [Agents](/api/agents) and [Cron schedules](/compute/cron-schedules) |
| Serve your own open-weight model | [LLM inference](/compute/llm-inference) on a GPU instance |
| Custom diffusion graphs | [ComfyUI](/compute/comfyui-pipelines) on a GPU instance |
| Train a LoRA | [LoRA fine-tuning](/compute/lora-finetuning) on a GPU instance |
| Renders, builds, batch CPU work | a `c5` or `m5` instance |
| A website or your own API | an instance with `docker` and `nginx-certbot` [presets](/compute/startup-scripts-presets), an [Elastic IP and a domain](/compute/networking-dns) |

## Batch job on a temporary machine

1. Create an instance with `max_runtime_hours` slightly above the expected duration.
2. Copy the code and data with `scp`, run over SSH.
3. Upload the results to [storage](/api/storage) or copy them back.
4. Terminate the instance.

A complete script for this is in [Automating Compute](/compute/cli-iac#_5-github-actions-workflow).
