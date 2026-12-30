# Practical Sandboxes & MicroVM Recipes

Snippets for the `code` parameter of a `code.python` node. How to create and run the workflow, limits and billing: [Sandboxes](/compute/agent-sandboxes).

Each snippet reads the global `input` (a dict with the previous node's data) and assigns its answer to `result`.

## Recipes

### 1. Filter and aggregate with pandas

```python
import pandas as pd
df = pd.DataFrame(input["records"])
result = df[df["sales"] > 100].groupby("region")["sales"].sum().to_dict()
```

### 2. Basic statistics with NumPy

```python
import numpy as np
data = np.array(input["values"])
result = {"mean": float(data.mean()), "std": float(data.std()), "max": float(data.max())}
```

### 3. Resize and blur an image with Pillow

Pass the image as base64.

```python
import base64, io
from PIL import Image, ImageFilter

img = Image.open(io.BytesIO(base64.b64decode(input["image_b64"])))
img.thumbnail((1024, 1024))
out = io.BytesIO()
img.filter(ImageFilter.BLUR).save(out, format="PNG")
result = {"image_b64": base64.b64encode(out.getvalue()).decode()}
```

### 4. Flatten nested JSON

```python
import json
data = json.loads(input["json_string"])
flat = {}
for key, value in data.items():
    if isinstance(value, dict):
        for k, v in value.items():
            flat[f"{key}_{k}"] = v
    else:
        flat[key] = value
result = flat
```

### 5. Extract email addresses

```python
import re
emails = re.findall(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+", input["text"])
result = {"emails": sorted(set(emails)), "count": len(emails)}
```

### 6. CSV to JSON

```python
import csv, io
result = {"rows": list(csv.DictReader(io.StringIO(input["csv_data"])))}
```

### 7. Check Python syntax with `ast`

```python
import ast
try:
    tree = ast.parse(input["source"])
    result = {"valid": True, "functions": sum(isinstance(n, ast.FunctionDef) for n in ast.walk(tree))}
except SyntaxError as e:
    result = {"valid": False, "error": str(e)}
```

### 8. Fit a linear trend

```python
import numpy as np
from sklearn.linear_model import LinearRegression

x = np.array(input["x"]).reshape(-1, 1)
model = LinearRegression().fit(x, np.array(input["y"]))
result = {"predictions": model.predict(np.array(input["next_x"]).reshape(-1, 1)).tolist()}
```

### 9. Smooth a time series with SciPy

```python
from scipy.signal import savgol_filter
result = {"smoothed": savgol_filter(input["series"], window_length=5, polyorder=2).tolist()}
```

## Chunking Large Inputs

A call is limited to 120 seconds and 1024 MB. Split large data into several runs (or a loop node) and merge the results on your side.
