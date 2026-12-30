# GPU Comparison & Benchmarking

We do not publish performance figures for instances: results depend on the model, its settings and your code. Measure on your own workload.

## Hardware

| Instance type | GPU | GPU memory | vCPU | RAM | On-demand / h | Spot / h |
|---------------|-----|------------|------|-----|---------------|----------|
| `g4dn.xlarge` | NVIDIA T4 | 16 GB | 4 | 16 GB | $0.528 | $0.198 |
| `g4dn.2xlarge` | NVIDIA T4 | 16 GB | 8 | 32 GB | $0.753 | $0.272 |
| `g5.xlarge` | NVIDIA A10G | 24 GB | 4 | 16 GB | $1.012 | $0.383 |
| `g5.2xlarge` | NVIDIA A10G | 24 GB | 8 | 32 GB | $1.202 | $0.449 |
| `g5.4xlarge` | NVIDIA A10G | 24 GB | 16 | 64 GB | $1.612 | $0.602 |

Prices are the seeded catalog values; read the current ones from `GET https://apis.fotohub.app/compute/v1/catalog`.

Choose the A10G when the model needs more than 16 GB or speed matters; choose the T4 when the model fits and price matters. More vCPU and RAM (the larger sizes) helps data loading and preprocessing, not the GPU itself.

## Run your own benchmark

1. Create an instance with `max_runtime_hours: 1` ([how](/compute/gpu-rental#launch-a-gpu-instance)).
2. Install the driver and your software.
3. Time a representative job several times and discard the first run, which includes model loading.
4. Compute cost per result: `hourly price / results per hour`.
5. Terminate the instance.

```bash
nvidia-smi --query-gpu=name,memory.used,memory.total,utilization.gpu --format=csv -l 5
```

```python
import time
import statistics

def benchmark(job, runs=6):
    times = []
    for _ in range(runs):
        start = time.perf_counter()
        job()
        times.append(time.perf_counter() - start)
    return statistics.median(times[1:])
```
