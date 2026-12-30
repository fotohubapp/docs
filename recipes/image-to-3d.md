# 2D Photo to AR-Ready 3D Mesh

Turn a product photo into a 3D model you can show on the web or prepare for AR.

---

## Pipeline

1. Use a sharp photo with one object, filling most of the frame, on a plain background.
2. Generate with [`POST /v1/ai/generate/3d`](/api/3d-generation).
3. Download the file and, if needed, post-process it in your own 3D tool.

The API delivers `glb`, `obj` or `stl`; the Hunyuan models deliver `glb`, `obj` or `fbx` and take a face count (`face_count`). It does not produce USDZ or calibrate real-world size; do those in a tool such as Blender.

## Generate

```python
import base64
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

with open("chair.png", "rb") as f:
    image = base64.b64encode(f.read()).decode()

result = client.generate_3d("image-to-3d", "fh-lite-3d", image=image, format="glb")

import requests
with open("chair.glb", "wb") as f:
    f.write(requests.get(result["url"], timeout=120).content)
```

For a textured result use [`fh-fast-3d`](/api/3d-generation#fotohub-3d-fast) or [`hunyuan-3d-3.6`](/api/3d-generation#hunyuan-3d-3-1), which run as jobs.

## Show it on the web

```html
<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js"></script>
<model-viewer src="chair.glb" camera-controls ar alt="Chair"></model-viewer>
```

`url` from the API is signed for 2 hours, so host your own copy of the file.

## A batch of photos

```python
import base64, pathlib
from concurrent.futures import ThreadPoolExecutor
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

def convert(path):
    image = base64.b64encode(path.read_bytes()).decode()
    return path.name, client.generate_3d("image-to-3d", "fh-lite-3d", image=image)["url"]

with ThreadPoolExecutor(max_workers=2) as pool:
    for name, url in pool.map(convert, pathlib.Path("photos").glob("*.png")):
        print(name, url)
```

Each generation costs $0.160772 at `standard` quality and a failure is refunded. Keep concurrency low and back off on `429`.
