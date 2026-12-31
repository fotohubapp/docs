# Python SDK

The official Python client for the FOTOhub API: images, video, audio, 3D, chat and billing
through one package. This page documents **`fotohub` 1.14.3**, the current release on PyPI.

- Two clients with the same methods: `FotoHub` (synchronous) and `AsyncFotoHub` (`async` / `await`).
- Every method returns the API's JSON as a plain `dict` (or `list`). Index it with
  `result["images"]`, not attribute access.
- Retries with exponential backoff and an automatic idempotency key, so a retried call is charged once.
- Typed exceptions for every error class, and type hints on every parameter (`py.typed`).

Source: [github.com/fotohubapp/sdk-python](https://github.com/fotohubapp/sdk-python) ·
Package: [pypi.org/project/fotohub](https://pypi.org/project/fotohub/)

## Installation

::: code-group

```bash [pip]
pip install fotohub
```

```bash [uv]
uv add fotohub
```

```bash [poetry]
poetry add fotohub
```

:::

Requires Python 3.9 or newer. The only runtime dependencies are `httpx` (0.24+) and `pydantic` (2.0+).
There are no optional extras.

```python
import fotohub

print(fotohub.__version__)  # "1.14.3"
```

## Authentication

Create an API key at [fotohub.app/settings/api](https://fotohub.app/settings/api). The client
reads it from the `FOTOHUB_API_KEY` environment variable when you do not pass one:

```bash
export FOTOHUB_API_KEY="fh_live_..."
```

```python
from fotohub import FotoHub

client = FotoHub()                       # reads FOTOHUB_API_KEY
client = FotoHub(api_key="fh_live_...")  # or pass it explicitly
```

The key is sent as `Authorization: Bearer <key>` and `x-api-key: <key>` on every request. Keep it
on the server: never ship it in browser or mobile code.

| Environment variable | Used for | Default |
|---|---|---|
| `FOTOHUB_API_KEY` | `api_key` when the argument is omitted | none |
| `FOTOHUB_BASE_URL` | `base_url` when the argument is omitted | `https://apis.fotohub.app` |

## Client configuration

```python
from fotohub import FotoHub

client = FotoHub(
    api_key="fh_live_...",                # default: FOTOHUB_API_KEY
    base_url="https://apis.fotohub.app",  # default: FOTOHUB_BASE_URL or this URL
    timeout=120.0,                        # seconds per HTTP request (default 120.0)
    max_retries=3,                        # retries for transient failures (default 3)
)
```

`FotoHub(api_key=None, *, base_url=None, timeout=120.0, max_retries=3)` is the complete
constructor; `AsyncFotoHub` takes the same arguments. Both are context managers that close the
underlying HTTP connection pool:

```python
from fotohub import FotoHub

with FotoHub() as client:
    result = client.generate_image("A ceramic mug on oak, soft daylight")
# or call client.close() yourself
```

## Sync and async clients

`AsyncFotoHub` has every method of `FotoHub` as a coroutine, including the namespaces
(`client.characters`, `client.product_shot`, `client.upscale_pro`, ...). The only sync-only
method is `gabriel_stream()`.

```python
import asyncio

from fotohub import AsyncFotoHub


async def main() -> None:
    async with AsyncFotoHub() as client:
        results = await asyncio.gather(
            client.generate_image("A sunset over mountains"),
            client.generate_image("A forest in morning mist"),
            client.generate_image("An ocean wave at golden hour"),
            return_exceptions=True,
        )
        for r in results:
            print(r if isinstance(r, Exception) else r["images"][0])


asyncio.run(main())
```

Use `return_exceptions=True` with `gather`: without it the first failure cancels the gather on
your side while the other generations keep running on the server, and they are still billed.

## Images

### Generate

```python
from fotohub import FotoHub

client = FotoHub()

result = client.generate_image(
    "Product shot of a ceramic mug on oak, soft daylight",
    model="seedream-5-0-260128",  # the default
    aspect_ratio="4:3",
    image_size="2K",              # "1K" | "1.5K" | "2K" | "3K" | "4K"; priced per tier
    num_images=2,                 # 1-8
    negative_prompt="blurry, low quality",
    seed=42,
)

for image in result["images"]:
    print(image["url"] if isinstance(image, dict) else image)
print(result["cost_usd"], result["currency"])
```

`generate_image(prompt, *, model, width, height, aspect_ratio, num_images, image_size,
negative_prompt, style, seed, output)`. Prefer `aspect_ratio` over `width` / `height`: the API
then picks dimensions the model supports. You pay per image the provider actually delivers; if a
model caps `num_images` lower, the difference is refunded. Some models (`nano-banana-*`, `kling-image-*`,
`midjourney-*`, `vega-image-*`, `hunyuan-image-3.5`) are queued instead: the call returns a `job_id`,
and you poll `GET /v1/ai/generate/image/{job_id}` until `status` is `completed`, when `images` holds URLs. The result has `images`, `model`,
`cost_usd`, `currency` and `billing`. The API is a prepaid USD wallet, so there is no
`credits_used`.

`guidance_scale` and `steps` are not parameters of this method; passing them raises `TypeError`.
`client.list_models("image")` returns the image models with their prices.

### IDA Q (FOTOhub's own image models)

Both methods submit a job and poll it until it finishes, so they return finished images:

```python
from fotohub import FotoHub

client = FotoHub()

image = client.generate_ida_q2(
    "A jazz night poster, bold typography",
    size_tier="HD",          # "1K" | "HD" | "FULL"
    preset="balanced",       # "fast" | "balanced" | "max"
    aspect_ratio="4:5",
)
print(image["images"][0], image["cost_usd"])
```

| Method | Notes |
|---|---|
| `generate_ida_q(prompt, *, aspect_ratio, image_size, num_images, seed, poll_interval=3.0, timeout=300.0, output)` | Calls the earlier `ida-q-image` model, which is switched off (`503`). Use `generate_ida_q2` |
| `generate_ida_q2(prompt, *, size_tier, preset, aspect_ratio, num_images, transparent, seed, style, palette, layout, job_id, poll_interval=5.0, timeout=900.0, output)` | IDA Q Image 2. `job_id` is the idempotency key, minted when omitted |

Refusals keep their status class and carry the server code in `exc.code`: `QUEUE_FULL`,
`TOO_MANY_ACTIVE`, `DAILY_LIMIT` (`RateLimitError`), `PLAN_REQUIRED` (`AuthError`),
`MODEL_DISABLED` (`ServerError`). See [IDA Q](/api/ida-q).

### Edit, background removal, upscale

```python
from fotohub import FotoHub

client = FotoHub()

edited = client.edit_image(
    "https://example.com/room.jpg",
    "Replace the sofa with a green velvet one",
    mode="inpaint",
    mask_url="https://example.com/sofa-mask.png",
)
```

`remove_background()` and `upscale_image()` do not work in 1.14.3: they send an edit mode that the API
refuses with `400`. Nothing is charged. Use `stability_remove_background()` and `stability_upscale()`
([base64 tools](#image-tools-base64-in-base64-out)) or call
[`POST /v1/images/remove-background`](/api/background-removal#remove-background). For generative 4K
upscaling of images and videos use [`client.upscale_pro`](#upscale-pro).

### Image analysis and prompt help

```python
from fotohub import FotoHub

client = FotoHub()

info = client.analyze_image(
    "https://example.com/shoe.jpg",
    features=["labels", "objects", "colors"],
    max_labels=10,
)
print(info["labels"], info["auto_tags"])

better = client.enhance_prompt("a mug on a table", style="photographic")  # returns a str
print(better)
```

### Image tools (base64 in, base64 out)

The `stability_*` methods take the image as a base64 string, not a URL.

```python
import base64

from fotohub import FotoHub

client = FotoHub()

with open("photo.png", "rb") as f:
    image_b64 = base64.b64encode(f.read()).decode()

for tool in client.stability_tools():  # the catalogue, with prices
    print(tool["id"], tool["price_usd"])

up = client.stability_upscale(image_b64, type="fast")  # $0.160772, as "creative" and "conservative"
nobg = client.stability_remove_background(image_b64)  # $0.107181
```

Also available: `stability_erase(image_base64, mask_base64)` ($0.214362) and the generic
`stability_run(tool_id, image_base64, *, mask, prompt, reference, seed, negative_prompt, output_format="png")`.

::: warning Retired tools
`stability_inpaint`, `stability_outpaint`, `stability_search_replace`, `stability_recolor` and
`stability_style_transfer` call tools that are switched off: the API answers `410`, names the replacement and
charges nothing. Call [`POST /v1/images/instruct-edit`](/api/image-editing#instruction-edit-extend-and-variations)
instead, and [`POST /v1/images/extend`](/api/image-editing#extend) for `stability_outpaint`.
:::

## Video

### Generate a video

Every current video model is queued: the API answers `202` with a `job_id`, and you poll until the
job finishes. `generate_seedance()` does the submit and the polling for any of these models, not only
Seedance, so use it for all video:

```python
from fotohub import FotoHub

client = FotoHub()

result = client.generate_seedance(
    "A drone shot over a tropical beach at sunrise",
    model="veo-3.1-fast",
    duration=8,
    resolution="720p",
    aspect_ratio="16:9",
    generate_audio=True,
)
print(result["video_url"], result["duration"])
```

`generate_video()` only waits for jobs whose status is `processing`, so for a queued model it hands
back the submit response (`job_id`, `status: "queued"`) without a `video_url`. It also defaults to a
switched-off model, so pass `model` if you call it. `wait_for_video()` is deprecated: it returns the
dict you pass it unchanged.

Lengths and resolutions differ per model (Veo renders 4, 6 or 8 seconds); a value a model does not
render answers `400` and nothing is charged. See [Video Generation](/api/video-generation).

### Seedance (long clips, video editing)

Seedance always runs as a job. `generate_seedance()` submits it and polls until it finishes.

```python
from fotohub import FotoHub

client = FotoHub()

result = client.generate_seedance(
    "A lone hiker crossing a snowfield, wind picking up, wide drone shot",
    model="seedance-2-5",   # the default: 4-30 s in one clip, 480p or 720p
    duration=15,
    resolution="720p",
    generate_audio=True,
)
print(result["video_url"], result["cost_usd"])

# Edit or extend an existing clip; duration=-1 keeps the source length
edited = client.generate_seedance(
    "Make it golden hour, warmer light on the subject's face",
    reference_videos=["https://example.com/clip.mp4"],
    duration=-1,
)

# Keep a face consistent: register a portrait once, then reuse the asset id
asset = client.register_video_asset("https://example.com/face.jpg")
same_face = client.generate_seedance(
    "The same woman walking through a night market, neon reflections",
    asset_ids=[asset["asset_id"]],
    duration=10,
)
```

With `reference_videos` the seconds of the source clips are
[charged as well](/api/video-generation#extend-an-existing-video).

Other arguments: `aspect_ratio`, `image_url`, `last_frame_url`, `reference_images`,
`reference_audios`, `output_format`, `negative_prompt`, `seed`, `callback_url`, `smart_ratio`,
`smart_duration`, `poll_interval` (default 10.0), `timeout` (default 1800.0) and `output`. Registered assets: `list_video_assets(limit=50, offset=0)`, `get_video_asset(asset_id)`,
`delete_video_asset(asset_id)`.

### AI video jobs (`client.ai_video`)

Motion clips with sound, talking-head clips from your own portrait, and dubbing. API keys only.

```python
from fotohub import FotoHub

client = FotoHub()

out = client.ai_video.generate("A lighthouse at dusk, waves rolling in")
video = client.ai_video.wait_for_job(out["job"]["id"])

dub = client.ai_video.dub("https://example.com/talk.mp4", ["de", "fr"], source_language="en")
```

| Method | Notes |
|---|---|
| `generate(prompt, *, image, duration, resolution, seed, quote_credits, request_id)` | 720p, 5 s, with sound |
| `avatar(portrait, *, consent, mode, audio, script, language, voice_ref, voice_consent, prompt, gesture, seed, quote_credits, request_id)` | Talking head up to 5 s; `consent` is required |
| `dub(source, languages, *, source_language, glossary, voice_ref, voice_consent, quote_credits, request_id)` | Up to 5 languages, one job each; `quote_credits` is the total |
| `get(job_id)` / `wait_for_job(job_id, *, poll_interval=5.0, timeout=1800.0, on_progress)` | Read or wait for a job |

Fields and prices: [AI Video](/api/ai-video).

### Video timeline (headless editing)

Build a timeline project from media, edit it with operations, and render it. Project calls are
free; rendering is paid per output minute. Full reference: [Video timeline](/api/video-timeline).

```python
from fotohub import FotoHub

client = FotoHub()

project = client.create_video_project(
    title="Launch teaser",
    aspect="9:16",
    media=[{"url": "https://example.com/a.mp4"}, {"url": "https://example.com/b.mp4"}],
)
pid = project["projectId"]

print(client.lint_video_project(pid))                  # problems before rendering
job = client.render_video_project(pid, format="mp4", quality="high")
done = client.wait_for_video_job(job["jobId"], timeout=1800.0)
print(done["outputUrl"])
```

Also: `get_video_project`, `list_video_projects`, `delete_video_project`, `apply_video_ops`
(guarded by `expected_save_rev`; a stale revision raises `SaveConflictError`),
`digest_video_project`, `capture_video_project`, `auto_edit_video_project`,
`apply_video_auto_edit`, `get_video_ops_catalog`, `get_video_job`, and the analysis helpers
`detect_video_scenes`, `detect_video_silence`, `detect_video_beats`, `transcribe_video`,
`get_video_transcription`. `render_video_project`, `capture_video_project` and
`auto_edit_video_project` also accept `wait=True` with `max_wait` (seconds).

## Audio

```python
from fotohub import FotoHub

client = FotoHub()

track = client.generate_music(
    "Upbeat electronic track with heavy bass and synth arpeggios",
    duration=30,          # whole seconds
    genre="electronic",
    instrumental=True,
)
print(track["audio_url"], track["duration"], track["cost_usd"])

sfx = client.generate_sfx("Heavy wooden door slamming shut", duration=5)
print(sfx["audio_url"])

speech = client.generate_speech("Welcome to our store!", language="en", speed=1.0)
print(speech["audio_url"], speech["characters_processed"])

text = client.transcribe("https://example.com/interview.mp3", language="auto")
print(text)

translated = client.translate("Hello, how are you?", "pl")
print(translated["translated_text"])
```

| Method | Signature |
|---|---|
| `generate_music` | `(prompt, *, model, duration=30, genre, mood, tempo=120, instrumental=True, output)` |
| `generate_sfx` | `(prompt, *, duration=5, output)` |
| `generate_speech` | `(text, *, voice_id, model, language="pl", speed=1.0, pitch=0, output)` |
| `transcribe` | `(audio_url, *, language="auto")` |
| `translate` | `(text, target_language, *, source_language)` |

`translate()` returns your input text unchanged when the provider times out, rather than raising.

### Music edits (`client.music_edit`)

Re-do a section or a lyric line of a song, or score a video, splicing the result back into the
original. Every edit has a free `quote_*` twin:

```python
from fotohub import FotoHub

client = FotoHub()

src = "audio/<your-user-id>/song.flac"
args = dict(source_duration_s=184.0, start_s=62.0, end_s=84.0,
            instruction="Make the chorus more energetic")
quote = client.music_edit.quote_section(src, **args)
print(quote["usd"], quote["available"])

job = client.music_edit.edit_section(src, **args)["job"]
done = client.music_edit.wait_for_job(job["job_id"])
print(done["result"]["url"])
```

Methods: `config`, `quote_section`, `edit_section`, `quote_lyrics`, `edit_lyrics`,
`quote_soundtrack`, `soundtrack`, `jobs`, `get_job`, `cancel_job`, `wait_for_job`.
See [Music Edits](/api/music-edit) for the response fields.

## 3D

With `fh-lite-3d` and `fh-text-3d`, `generate_3d()` returns the finished mesh. The image is base64, not a URL.

```python
import base64

from fotohub import FotoHub

client = FotoHub(timeout=180.0)

with open("chair.png", "rb") as f:
    image_b64 = base64.b64encode(f.read()).decode()

mesh = client.generate_3d(mode="image-to-3d", model="fh-lite-3d", image=image_b64, format="glb")
print(mesh["file_id"], mesh["url"], mesh["cost_usd"])  # url is signed for 2 hours

text_mesh = client.generate_3d("text-to-3d", "fh-text-3d", prompt="A low-poly wooden chair")

fresh = client.get_3d_status(mesh["file_id"])  # free: a new signed url for a stored mesh
for m in client.list_3d_models():
    print(m["id"], m["price_usd"], m["available"])
```

`generate_3d(mode, model, *, image, prompt, quality="standard", format="glb", options)`.
`format` is `glb`, `obj` or `stl` (`usdz` is refused with `422`). `quality` sets the price of `fh-lite-3d`:
`draft` and `standard` $0.160772, `high` $0.96463, `ultra` $1.87567.

`hunyuan-3d-3.6`, `hunyuan-3d-3.1` and `fh-fast-3d` are jobs: `generate_3d()` returns a `job_id` and a
`poll_url`. Poll that URL with your key (`get_3d_status()` reads finished models only); see
[Hunyuan 3D](/api/3d-generation#hunyuan-3d-3-1) for the options, prices and limits.
`wait_for_3d()` is kept for old code only.

## Virtual try-on

A try-on is a job: submit, then wait (a render takes about 11 seconds).

```python
from fotohub import FotoHub

client = FotoHub()

job = client.tryon(
    "https://example.com/person.jpg",
    garment_image_url="https://example.com/shirt.png",
    category="tops",               # "tops" | "bottoms" | "one-pieces"
    garment_photo_type="flat-lay",
)
result = client.wait_for_tryon(job["job_id"], timeout=120.0)
print(result["images"][0])

# A top and a bottom in one job (exactly one of each)
outfit = client.tryon(
    "https://example.com/person.jpg",
    garments=[
        {"garment_image_url": "https://example.com/tee.png", "category": "tops"},
        {"garment_image_url": "https://example.com/jeans.png", "category": "bottoms"},
    ],
)
done = client.wait_for_tryon(outfit["job_id"])
partial = (done.get("metadata") or {}).get("partial_failure")
if partial:
    print("missing:", partial["slot"])
```

`get_tryon_status(job_id)` reads a job once. A partly failed outfit completes rather than
raising: the top-only render comes back, part of the charge is refunded and
`metadata.partial_failure` says which slot is missing.

## Characters, Product Shot, Video Edit

Namespaces that work the same way on `FotoHub` and `AsyncFotoHub`. Each charged call has a free
quote, takes a `request_id` (minted when you omit it and reused on the SDK's own retries) and
returns a job you wait on.

| Namespace | Reference | Methods |
|---|---|---|
| `client.characters` | [Character Studio](/api/characters) | `config`, `quote`, `create`, `list`, `get`, `update`, `delete`, `regenerate_sheet`, `resolve`, `quote_generation`, `generate`, `jobs`, `get_job`, `cancel_job`, `wait_for_job` |
| `client.product_shot` | [Product Shot](/api/product-shot) | `config`, `quote`, `create`, `list_jobs`, `get_job`, `cancel_job`, `wait_for_job`, `presets`, `create_preset`, `delete_preset` |
| `client.product_shot.batches` | [Product Shot](/api/product-shot#batches) | `quote`, `create`, `list`, `get`, `items`, `cancel`, `retry_failed`, `resume`, `build_archive`, `get_archive`, `wait` |
| `client.video_edit` | [Video Edit by Chat](/api/video-edit) | `config`, `create_session`, `sessions`, `get_session`, `archive_session`, `quote`, `edit`, `undo`, `revert`, `get_turn`, `cancel_turn`, `wait_for_turn` |
| `client.music_edit` | [Music Edits](/api/music-edit) | see [Music edits](#music-edits-client-music-edit) |

```python
from fotohub import FotoHub

client = FotoHub()

# A character from a description, then an image of it
created = client.characters.create("Mia", source="prompt", prompt="Freckled barista, red beanie")
client.characters.wait_for_job(created["job"]["job_id"])
gen = client.characters.generate(created["character"]["id"], "Mia pouring latte art",
                                 model="seedream-5-0-260128", aspect_ratio="3:4")
image = client.characters.wait_for_job(gen["job"]["job_id"])
print(image["result"]["image"]["url"])

# A product photo on a generated background
q = client.product_shot.quote("photos/<your-user-id>/shoe.jpg", preset_id="studio_white")
print(q["total"], q["available"])
shot = client.product_shot.create(
    "photos/<your-user-id>/shoe.jpg",
    preset_id="studio_white",
    consent_us_processing=True,  # cut-outs are made in the United States
    consent_version=client.product_shot.config()["residency"]["consent_version"],
)
done = client.product_shot.wait_for_job(shot["jobs"][0]["job_id"])

# Edit a clip with plain-language instructions
session = client.video_edit.create_session(
    "videos/<your-user-id>/clip.mp4", duration_s=12.0, width=1920, height=1080
)["session"]
turn = client.video_edit.edit(session["id"], "Make the sky stormy", selection=(2.0, 6.0))["turn"]
edited = client.video_edit.wait_for_turn(turn["turn_id"])
print(edited["result"]["url"])
```

- `wait_for_job` / `wait_for_turn` raise `FotoHubError` when the job failed or was cancelled
  (`exc.response_body` is the job view and says whether it was refunded) and
  `fotohub.TimeoutError` when `timeout` passes (the job keeps running).
- `batches.wait` returns a finished batch even when some images failed: read `counts` and call
  `retry_failed`.
- `403 feature_disabled` is an `AuthError`, `402` an `InsufficientFundsError`, `422` a
  `ValidationError` (nothing charged).

## Upscale Pro

Generative 4K upscaling for images and videos, on the Professional plan and up.

```python
from fotohub import FotoHub, PriceChangedError

client = FotoHub()

img = client.upscale_pro.image("https://example.com/photo.jpg", scale=4)

q = client.upscale_pro.quote("video", width=1280, height=720, fps=30, seconds=18)  # free
try:
    job = client.upscale_pro.video("https://example.com/clip.mp4", quote_credits=q.get("credits"))
    done = client.upscale_pro.wait_for_job(job["job_id"])
    print(done["result"]["url"])
except PriceChangedError as e:
    # nothing was charged: show the new price, then resend with it
    print(e.quoted_credits, e.current_credits, e.billed_seconds)
```

Methods: `quote(kind, *, width, height, scale, fps, seconds)`,
`image(image_url, *, scale, wait, client_ref)`,
`video(video_url, *, scale, start_seconds, max_seconds, quote_credits, client_ref)`,
`jobs(*, active, kind, limit)`, `job(job_id)`, `cancel(job_id)`,
`wait_for_job(job_id, *, poll_interval=5.0, timeout=1800.0, on_progress)`.
After a 5xx or a read timeout, version 1.14.3 and older do not repeat `image` / `video`: check
`jobs(active=True)` before starting again. Newer versions repeat them with the same key. See
[Upscale Pro](/api/upscale-pro).

## Chat

OpenAI-shaped chat completions. Current models: `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`
(the default), `gpt-5.4` and `gpt-5.4-mini`; `client.list_models("text")` is the live list.

```python
from fotohub import FotoHub

client = FotoHub()

response = client.chat(
    [
        {"role": "system", "content": "You are a concise product copywriter."},
        {"role": "user", "content": "Write a tagline for a ceramic mug."},
    ],
    model="gpt-5.6-terra",
    temperature=0.7,
    max_tokens=200,
)
print(response["choices"][0]["message"]["content"])
print(response["usage"], response["cost_usd"])
```

`chat(messages, *, model="gpt-5.6-luna", temperature=0.7, max_tokens=2048, stream=False, tools,
tool_choice)`. You pay for real token counts. Retired model ids return
`400 model_not_available`.

### Streaming

`stream=True` returns a `ChatStream` (on `AsyncFotoHub`, an `AsyncChatStream`):

```python
from fotohub import FotoHub

client = FotoHub()

with client.chat([{"role": "user", "content": "Write a short poem about the sea."}], stream=True) as stream:
    for chunk in stream:
        if chunk.delta_content:
            print(chunk.delta_content, end="", flush=True)
```

```python
import asyncio

from fotohub import AsyncFotoHub


async def main() -> None:
    async with AsyncFotoHub() as client:
        stream = await client.chat([{"role": "user", "content": "Hi"}], stream=True)
        async with stream:
            async for chunk in stream:
                print(chunk.delta_content or "", end="")


asyncio.run(main())
```

`stream.collect()` consumes the stream and returns the whole text. Errors that happen after the
stream started arrive as frames, not as exceptions.

### Tool calls

```python
from fotohub import FotoHub

client = FotoHub()

resp = client.chat(
    [{"role": "user", "content": "Weather in Warsaw?"}],
    tools=[{
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Current weather for a city",
            "parameters": {"type": "object", "properties": {"city": {"type": "string"}}},
        },
    }],
    tool_choice="auto",
)
choice = resp["choices"][0]
if choice["finish_reason"] == "tool_calls":
    print(choice["message"]["tool_calls"])
```

### OpenAI SDK compatibility

The chat endpoint also accepts the official `openai` package:

```python
from openai import OpenAI

oai = OpenAI(api_key="fh_live_...", base_url="https://apis.fotohub.app/v1/ai")
reply = oai.chat.completions.create(
    model="gpt-5.6-luna",
    messages=[{"role": "user", "content": "Hello"}],
)
print(reply.choices[0].message.content)
```

### Gabriel (routing)

Gabriel returns a routing decision (which feature and model to use), not a completion.

```python
from fotohub import FotoHub

client = FotoHub()

decision = client.gabriel_classify("I want a logo for my coffee shop", language="en")
print(decision["action"], decision.get("target"), decision.get("model_selected"))

print(client.gabriel_suggest("make me a log", tab="image"))   # autocomplete
print(client.gabriel_recommend(credits_remaining=40))          # idle suggestions
```

`gabriel_stream(prompt, *, language, context)` streams the same decision as frames (sync client only).

## Jobs and polling

Most methods return finished results. The ones that queue either poll for you or give you a
`wait_*` helper. All intervals and timeouts are in **seconds**.

| Operation | Starts with | Wait with | Defaults (`poll_interval` / `timeout`) |
|---|---|---|---|
| Video | `generate_seedance()` | built in | 10.0 / 1800.0 |
| IDA Q 1.0 / Image 2 | `generate_ida_q()` / `generate_ida_q2()` | built in | 3.0 / 300.0 and 5.0 / 900.0 |
| Try-on | `tryon()` | `wait_for_tryon(job_id)` | 3.0 / 120.0 |
| Timeline render, capture, auto-edit | `render_video_project()`, ... | `wait_for_video_job(job_id)` | 3.0 / 1800.0 |
| AI video | `client.ai_video.*` | `client.ai_video.wait_for_job(job_id)` | 5.0 / 1800.0 |
| Upscale Pro | `client.upscale_pro.*` | `client.upscale_pro.wait_for_job(job_id)` | 5.0 / 1800.0 |
| Characters | `client.characters.*` | `client.characters.wait_for_job(job_id)` | 3.0 / 600.0 |
| Product Shot | `client.product_shot.create()` | `wait_for_job(job_id)`, `batches.wait(batch_id)` | 3.0 / 300.0, 5.0 / 3600.0 |
| Video Edit | `client.video_edit.edit()` | `wait_for_turn(turn_id)` | 5.0 / 900.0 |
| Music Edit | `client.music_edit.*` | `wait_for_job(job_id)` | 4.0 / 900.0 |

The namespace waiters take an `on_progress` callback that receives each polled view:

```python
from fotohub import FotoHub

client = FotoHub()

out = client.ai_video.generate("Paper boats on a rainy street")
video = client.ai_video.wait_for_job(
    out["job"]["id"],
    poll_interval=5.0,
    timeout=900.0,
    on_progress=lambda view: print(view.get("status")),
)
```

A wait that runs out raises `fotohub.TimeoutError` (`VideoJobTimeoutError` for
`wait_for_video_job`). The job is not cancelled: read it again later with the matching `get`
method (`get_tryon_status`, `get_video_job`, `ai_video.get`, `upscale_pro.job`,
`characters.get_job`, ...). [Webhooks](#webhooks) let you skip polling altogether.

## Deliver a Generation to Your Bucket (`output=`)

Since **1.14.2**, every generation method whose endpoint accepts `output` takes it as an
argument: `generate_image`, `generate_ida_q`, `generate_ida_q2`, `edit_image`,
`generate_video`, `generate_seedance`, `generate_music`, `generate_sfx`,
`generate_speech` and `tryon`, on both `FotoHub` and `AsyncFotoHub`. The file is also
written to one of your S3-compatible FOTOhub buckets; the usual result URL keeps working.

```python
from fotohub import FotoHub, OutputTarget

client = FotoHub()  # reads FOTOHUB_API_KEY

target: OutputTarget = {
    "bucket": "acme",  # bucket id (UUID) or alias label, your own buckets only
    "prefix": "renders/{model}/{YYYY}-{MM}/{job_id}.{ext}",  # path template, optional
}
result = client.generate_image(
    "Product shot of a ceramic mug on oak, soft daylight",
    model="seedream-5-0-260128",
    output=target,  # or output="acme"
)

delivery = result["delivery"]          # fotohub.Delivery
print(delivery["keys"])                # the exact object keys
print(delivery["status"])              # "pending": the copy runs in the background

final = client.get_delivery(delivery["id"])   # GET /v1/deliveries/{id}
if final["status"] == "failed":
    # The generation charge was refunded; the file is still at result_urls.
    print(final["error_code"], final["refunded"], final["result_urls"])
```

| `output` key | Meaning |
|---|---|
| `bucket` (required) | Bucket id or alias label. An `output` without it raises `ValueError` before anything is sent, because the API would ignore it and keep the file only in FOTOhub storage. |
| `prefix` | [Path template](/guides/bucket-delivery#path-templates): `{model}` `{job_id}` `{user_id}` `{date}` `{YYYY}` `{MM}` `{DD}` `{HH}` `{mm}` `{ss}` `{name}` `{index}` `{ext}`. A key with no unique part gets `-<job_id>` appended; ending in `/` keeps the file's own name. |

`delivery` (`fotohub.Delivery`) carries `id`, `job_id`, `kind`, `routed_by`,
`destination_id`, `bucket`, `region`, `keys`, `status` (`pending` / `delivered` /
`failed`), `error_code`, `error`, `refunded` and `attempts`. For the methods that wait
for a job (`generate_video`, `generate_seedance`, `generate_ida_q`, `generate_ida_q2`,
`wait_for_tryon`) it comes with the completed result. `get_delivery()` returns a
`fotohub.DeliveryRecord`: the same fields plus `created_at`, `updated_at` and `result_urls`.
Delivery is retried up to 4 times; a failed one refunds the generation charge
(`refunded: False` means support refunds it manually) and sends a `delivery.failed` webhook.
Error codes and details: [Delivery to your bucket](/guides/bucket-delivery#when-delivery-fails).

## S3-compatible storage

Your FOTOhub buckets live under `/v1/storage/s3/*`. The SDK has **no storage helpers**: call those
endpoints with any HTTP client, using the same API key. Presigned URLs point at
`s3point.fotohub.app` and work with any S3 client.

```python
import os

import httpx

api = httpx.Client(
    base_url="https://apis.fotohub.app/v1/storage/s3",
    headers={"Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}"},
    timeout=30.0,
)

buckets = api.get("/buckets").json()   # a list of your buckets
bucket_id = buckets[0]["id"]

up = api.post(
    f"/buckets/{bucket_id}/objects/presign-upload",
    json={"key": "images/photo.jpg", "content_type": "image/jpeg", "expires_in": 3600},
).json()
with open("photo.jpg", "rb") as f:
    httpx.put(up["url"], content=f.read(), headers=up["headers"]).raise_for_status()

down = api.post(
    f"/buckets/{bucket_id}/objects/presign-download",
    json={"key": "images/photo.jpg", "expires_in": 600},
).json()
print(down["url"])
```

Both presign calls return `url`, `method`, `key` and `expires_in` (at most 3600 seconds); the
upload answer adds the `headers` to send with the `PUT`. Credentials, lifecycle, CDN and
replication: [Storage](/api/storage).

## Billing and usage

The API is billed from a prepaid USD wallet.

```python
from fotohub import FotoHub

client = FotoHub()

balance = client.get_balance()
print(balance["wallet"]["balance_usd"], balance["spend"]["this_month_usd"])

estimate = client.estimate_cost([
    {"type": "generate_image", "model": "seedream-5-0-260128", "count": 10},
])
print(estimate["total_usd"], estimate["sufficient"] and estimate["priced"])

for pkg in client.get_topup_packages():
    print(pkg["slug"], pkg["amount_usd"], pkg["bonus_usd"])
client.set_overage_limit(200.0)                   # hard monthly cap in USD, 0 disables
```

| Method | Returns |
|---|---|
| `get_balance()` | `wallet` (`balance_usd`, `pending_usd`, `total_topped_up_usd`, `currency`), `spend`, `billing_model` |
| `get_wallet()` / `get_credits()` | Wallet state / the per-operation price breakdown |
| `get_pricing()` / `get_plans()` / `list_models(category)` | Public price catalogue, plans, models with prices |
| `estimate_cost(operations)` | `total_usd`, `breakdown`, `sufficient` (`True`, `False`, or `None` when [not known](/api/billing#post-v1-billing-estimate)), `priced` |
| `get_topup_packages()` / `get_topup_package_list()` | The top-up packages |
| `get_transactions(*, page, page_size, type_filter)` | History |
| `set_overage_limit(hard_limit_usd, *, project_id)` | Monthly cap |
| `get_tier_catalog()` / `get_current_tier()` / `compare_tiers()` | API tiers |

Read `amount_usd` on a top-up package, never the number in its slug.

Topping up, subscribing and invoices need a signed-in browser session, so `create_topup()`,
`topup_wallet()`, `subscribe_tier()`, `apply_enterprise()` and `get_invoices()` answer `401` when
called with an API key. Do those in the [Console](https://fotohub.app/console/wallet).

## Pagination

List methods take explicit paging arguments; there is no auto-paginating iterator.

| Method | Paging arguments | Last page |
|---|---|---|
| `get_transactions(*, page=1, page_size=50, type_filter)` | `page`, `page_size` | `data` shorter than `page_size` |
| `list_video_assets(*, limit=50, offset=0)` | `limit`, `offset` | fewer than `limit` items |
| `client.product_shot.batches.items(batch_id, *, status, limit=200, offset=0)` | `limit`, `offset` | fewer than `limit` items |
| `list_video_projects(*, limit=50)`, `client.characters.list(*, limit=50)`, `client.product_shot.list_jobs(*, request_id, limit=20)`, `client.upscale_pro.jobs(*, active, kind, limit)` | `limit` only | newest first |

```python
from fotohub import FotoHub

client = FotoHub()

page, size = 1, 100
while True:
    batch = client.get_transactions(page=page, page_size=size)
    for tx in batch["data"]:
        print(tx["id"], tx.get("amount_usd"))
    if len(batch["data"]) < size:
        break
    page += 1
```

## Webhooks

```python
from fotohub import FotoHub

client = FotoHub()

hook = client.create_webhook(
    "Production",
    "https://example.com/webhooks/fotohub",
    ["generation.completed", "generation.failed", "delivery.failed"],
)
print(hook["id"], hook["secret"])  # store the secret to verify signatures

client.test_webhook(hook["id"])
for entry in client.get_webhook_logs(hook["id"]):
    print(entry)
```

Also `list_webhooks()`, `update_webhook(webhook_id, **fields)` and `delete_webhook(webhook_id)`.
Each delivery carries `X-FotoHub-Signature`, the HMAC-SHA256 hex digest of the raw body (no
`sha256=` prefix):

```python
import hashlib
import hmac


def verify_signature(raw_body: bytes, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)
```

Event catalogue and payloads: [Webhooks](/api/webhooks).

## Errors and exceptions

Every exception derives from `fotohub.FotoHubError` and carries `message`, `status_code`,
`response_body`, `code` (the server's machine code when it sent one) and `details`.

| Exception | Raised on | Extra attributes |
|---|---|---|
| `FotoHubError` | Base class; any other status (404, coded 409s, ...) | |
| `AuthError` | 401, 403 | |
| `InsufficientFundsError` | 402, or 403 `payment-required` (empty wallet, no API entitlement) | `required_usd`, `balance_usd`, `shortfall_usd`, `topup_url`, `operation` |
| `RateLimitError` | 429 | `retry_after` (seconds) |
| `ValidationError` | 400, 422 | `errors` |
| `UrlBlockedError` (a `ValidationError`) | 400 `url_blocked`: a URL parameter that is not a public `https://` URL on port 443 | `field`, `charged` |
| `ServerError` | 5xx | |
| `PricingNotConfiguredError` (a `ServerError`) | 503 / 424 `PRICING_NOT_CONFIGURED`; not retried | |
| `PriceChangedError` | 409 `price_changed`: the price moved away from your `quote_credits`; nothing charged | `quoted_credits`, `current_credits`, `billed_seconds` |
| `SaveConflictError` | 409 `save-conflict` on timeline edits | `current_save_rev` |
| `TimeoutError` | A request or a wait ran out of time | |
| `VideoJobTimeoutError` | `wait_for_video_job` ran out of time | `job_id` |
| `VideoJobFailedError` | A timeline job ended `failed` or `cancelled` | `job_id`, `reason`, `refunded` |

`InsufficientCreditsError` is a deprecated alias of `InsufficientFundsError` (the same class).
`fotohub.TimeoutError` is not Python's built-in `TimeoutError`; import it from `fotohub` when
you catch it.

```python
from fotohub import (
    AuthError,
    FotoHub,
    FotoHubError,
    InsufficientFundsError,
    RateLimitError,
    ValidationError,
)

client = FotoHub()

try:
    result = client.generate_image("Sunset over the fjords", model="seedream-5-0-260128")
except InsufficientFundsError as e:
    print(f"Need ${e.required_usd}, wallet has ${e.balance_usd}. Top up: {e.topup_url}")
except RateLimitError as e:
    print(f"Still rate limited after retries; retry in {e.retry_after}s")
except AuthError:
    print("Invalid or revoked API key")
except ValidationError as e:
    print("Invalid request:", e.message, e.errors)
except FotoHubError as e:
    print(f"[{e.status_code}] {e.code}: {e.message}")
```

The exception message is the server's reason. When a field you expect is empty, read
`e.response_body`, the parsed error body.

## Retries

Each call is retried up to `max_retries` times (default 3) with exponential backoff
(0.5 s, 1 s, 2 s, ..., capped at 30 s). A `Retry-After` header on a 429 is respected.

| Response | Retried |
|---|---|
| 429 | Yes, except `DAILY_LIMIT` and `TOO_MANY_ACTIVE` (they do not clear in seconds) |
| 500, 502, 503, 504 | Yes, except 503 `PRICING_NOT_CONFIGURED` / `MODEL_DISABLED` |
| Connection errors and timeouts | Yes |
| 409 `idempotency-in-progress` | Yes: your own earlier attempt is still running; the SDK waits for its result |
| 409 `order_outcome_unknown` | No: our service was restarted during the call and nobody knows whether it was carried out; check your results first |
| Any other 4xx | No |
| `upscale_pro.image` / `upscale_pro.video` after a 5xx or a read timeout | Yes in versions after 1.14.3, no in older ones |

`FotoHub(max_retries=0)` turns retries off.

## Idempotency

Every request that can charge you is sent with an `X-Idempotency-Key`, and all retries inside one
call reuse that key. The API replays the first result instead of running the job again, so a call
that was retried three times is charged once. Nothing to configure.

Two separate calls always get two different keys, even with identical arguments. To make a retry
safe across process restarts (a queue that may redeliver the same work), pass your own stable id
where a method offers one:

| Method | Your stable id |
|---|---|
| `client.characters.*`, `client.product_shot.*`, `client.video_edit.edit`, `client.music_edit.*`, `client.ai_video.*` | `request_id=` |
| `generate_ida_q2` | `job_id=` (a UUID) |
| `create_video_project`, `render_video_project`, `capture_video_project`, `auto_edit_video_project`, `apply_video_auto_edit` | `idempotency_key=` |

```python
import uuid

from fotohub import FotoHub

client = FotoHub()

order_id = "order-1042"
request_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"fotohub:{order_id}"))  # same input, same id
out = client.ai_video.generate("A ceramic mug turning on a plinth", request_id=request_id)
```

For other endpoints, call them over HTTP with your own `X-Idempotency-Key` header:

```python
import os

import httpx

job_id = "order-1042"
httpx.post(
    "https://apis.fotohub.app/v1/ai/generate/image",
    headers={
        "Authorization": f"Bearer {os.environ['FOTOHUB_API_KEY']}",
        "X-Idempotency-Key": f"job-{job_id}",  # stable across restarts
    },
    json={"prompt": "Product photo", "model": "seedream-5-0-260128"},
    timeout=120.0,
)
```

Streaming endpoints (`chat(stream=True)`, Gabriel, text-to-speech, story) are never keyed: a
stream cannot be replayed.

## Timeouts

There are two kinds, both in seconds:

- **`timeout` on the client** limits each HTTP request (default 120). Video and 3D models can
  hold the request open for minutes: raise it, e.g. `FotoHub(timeout=600.0)`.
- **`timeout` on a waiting method** limits how long the SDK keeps polling (`generate_video`,
  `generate_seedance`, `generate_ida_q*`, `wait_*`). `max_wait` plays the same role for
  `render_video_project(..., wait=True)` and the other timeline jobs.

Running out of either raises `fotohub.TimeoutError` (or `VideoJobTimeoutError`). A timed-out
wait does not cancel the job.

## Method reference

All methods below exist on `FotoHub` and, as coroutines, on `AsyncFotoHub`.

| Area | Methods |
|---|---|
| Images | `generate_image`, `generate_ida_q`, `generate_ida_q2`, `edit_image`, `remove_background`, `upscale_image`, `analyze_image`, `enhance_prompt` |
| Image tools (base64) | `stability_tools`, `stability_run`, `stability_upscale`, `stability_remove_background`, `stability_erase`; retired (`410`): `stability_inpaint`, `stability_outpaint`, `stability_search_replace`, `stability_recolor`, `stability_style_transfer` |
| Video | `generate_video`, `generate_seedance`, `register_video_asset`, `list_video_assets`, `get_video_asset`, `delete_video_asset`, `wait_for_video` (deprecated) |
| Video timeline | `create_video_project`, `get_video_project`, `list_video_projects`, `delete_video_project`, `apply_video_ops`, `digest_video_project`, `lint_video_project`, `capture_video_project`, `render_video_project`, `auto_edit_video_project`, `apply_video_auto_edit`, `get_video_job`, `wait_for_video_job`, `get_video_ops_catalog`, `detect_video_scenes`, `detect_video_silence`, `detect_video_beats`, `transcribe_video`, `get_video_transcription` |
| Audio and text | `generate_music`, `generate_sfx`, `generate_speech`, `transcribe`, `translate` |
| 3D | `generate_3d`, `get_3d_status`, `list_3d_models`, `wait_for_3d` (deprecated) |
| Try-on | `tryon`, `get_tryon_status`, `wait_for_tryon` |
| Chat and routing | `chat`, `gabriel_classify`, `gabriel_suggest`, `gabriel_recommend`, `gabriel_stream` (sync only) |
| Delivery | `get_delivery` |
| Billing | `get_balance`, `get_wallet`, `get_credits`, `get_pricing`, `get_plans`, `list_models`, `estimate_cost`, `get_topup_packages`, `get_topup_package_list`, `create_topup`, `topup_wallet`, `get_transactions`, `get_invoices`, `set_overage_limit`, `get_tier_catalog`, `get_current_tier`, `compare_tiers`, `subscribe_tier`, `apply_enterprise` |
| Webhooks | `list_webhooks`, `create_webhook`, `update_webhook`, `delete_webhook`, `test_webhook`, `get_webhook_logs` |
| Namespaces | `characters`, `product_shot` (with `product_shot.batches`), `video_edit`, `music_edit`, `upscale_pro`, `ai_video` |
| Lifecycle | `close` (or use the client as a context manager) |

Exported from `fotohub`: `FotoHub`, `AsyncFotoHub`, the exceptions above, `OutputTarget`,
`Delivery`, `DeliveryRecord`, `ChatStream`, `AsyncChatStream`, the namespace classes and
`__version__`.

## Changelog

| Version | Changes |
|---|---|
| 1.14.3 (December 2026) | Docs fixes: README and docstrings read the charge from `cost_usd` and name `FotoHubError` (status 404) where a `NotFoundError` was mentioned |
| 1.14.2 (December 2026) | `output=` on generation methods, `OutputTarget`, `Delivery` / `DeliveryRecord`, `get_delivery()` |
| 1.13.0 (October 2026) | `upscale_pro`, `ai_video`, `generate_ida_q2`, `generate_video(mode=)`, `PriceChangedError`, `UrlBlockedError`, `PricingNotConfiguredError`; `DAILY_LIMIT` / `TOO_MANY_ACTIVE` / `MODEL_DISABLED` not retried |
| 1.12.0 | `characters`, `product_shot`, `video_edit`, `music_edit` |
| 1.10.0 | Automatic `X-Idempotency-Key` on charged requests |

Full history: [GitHub releases](https://github.com/fotohubapp/sdk-python/releases).
