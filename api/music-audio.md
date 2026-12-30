# Music & Audio

Generate music and sound effects from text, turn text into speech, transcribe audio, separate stems, master a mix and dub translated lines. Every request is billed in USD from your prepaid wallet; `GET /v1/pricing` is the live price list.

| Capability | Endpoint | Limits |
|------------|----------|--------|
| [Music](#music-generation) | `POST /v1/ai/generate/music` | up to 300 seconds |
| [Sound effects](#sound-effects) | `POST /v1/ai/generate/sfx` | 1-30 seconds |
| [Text-to-speech](#text-to-speech) | `POST /v1/ai/generate/speech` | per model, see below |
| [Transcription](#speech-to-text-transcription) | `POST /v1/ai/transcribe` | 240 minutes |
| [Stems, mastering, dubbing](#stems-mastering-and-dubbing) | `POST /v1/audio/...` | 100 MB input |

---

## Music Generation

### Endpoint

```
POST /v1/ai/generate/music
```

The default model is `fotohub-music`, which runs on FOTOhub's own servers and answers synchronously with a finished `audio_url`. The [producer music models](#producer-music-models) run as jobs.

### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `prompt` | string | **Yes** | — | Genre, instruments, mood, energy, intended use. |
| `model` | string | No | `"fotohub-music"` | `minimax` is accepted and served by `fotohub-music`. `elevenlabs` is switched off (`410`). |
| `duration` | integer | No | `30` | Seconds. Under 10 is a `400`, over 300 is clamped. `fotohub-music` renders at least 30 seconds. |
| `genre`, `mood` | string | No | — | Added to the description. |
| `bpm` | integer | No | auto | 60-200. `tempo` is a deprecated alias. |
| `instrumental` | boolean | No | `true` | `false` allows vocals. |
| `lyrics` | string | No | — | Used when `instrumental` is `false`. |
| `vocal_language`, `vocal_gender` | string | No | `en`, `auto` | For vocal tracks. |

### Pricing

`fotohub-music` costs $0.107181 per track, twice that for tracks longer than 180 seconds. A failed generation is refunded.

### Response

```json
{
  "model": "fotohub-music",
  "cost_usd": 0.107181,
  "currency": "USD",
  "billing": { "cost_usd": 0.107181, "balance_usd": 12.4, "currency": "USD" },
  "audio_url": "https://s1.fotohub.app/storage/v1/object/sign/api-generations/...",
  "duration": 30
}
```

### Example

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

track = client.generate_music(
    "warm lo-fi beat for a product demo",
    model="fotohub-music",
    duration=30,
)
print(track["audio_url"], track["cost_usd"])
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });

const track = await client.generateMusic({
  prompt: "warm lo-fi beat for a product demo",
  model: "fotohub-music",
  duration: 30,
});
console.log(track.audio_url);
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/generate/music" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "fotohub-music", "prompt": "warm lo-fi beat for a product demo", "duration": 30, "bpm": 90}'
```

:::

---

## Producer music models

The same endpoint takes the [producer music models](/api/models#producer-models). They run as jobs: the answer is
`202` with a `job_id`, and you collect the `audio_url` from `poll_url`.

| Model ID | Producer | USD per track | Notes |
|----------|----------|--------------:|-------|
| `lyria-3` | Google | $0.048923 | |
| `lyria-3-pro` | Google | $0.096363 | |
| `minimax-music-2.6`, `minimax-music-3.0` | MiniMax | $0.180865 | optional `lyrics` |
| `mureka-song-9.5` | Mureka | $0.180865 | `lyrics` required |
| `mureka-instrumental-9.5` | Mureka | $0.180865 | |
| `mureka-easy-song-9.5` | Mureka | $0.600413 | |
| `elevenlabs-music-2.5` | ElevenLabs | $0.050405 - $0.594483 | `duration` 15, 30, 60, 120 or 180 (default 30) |

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/music" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "lyria-3-pro", "prompt": "warm cinematic strings, slow build", "instrumental": true}'
```

| Field | Notes |
|---|---|
| `prompt` | Required, up to 2000 characters. |
| `lyrics` | Up to 3000 characters, for models that take lyrics. |
| `instrumental` | `true` where the model supports it (MiniMax, Lyria). |
| `duration` | `elevenlabs-music-2.5` only. |
| `title` | Optional name of the track. |
| `output` | Deliver into your own bucket. |

### Jobs

```json
{
  "model": "lyria-3-pro",
  "job_id": "3f9c2a1e-6c1b-4f51-9a0e-2b7d6f0c9a11",
  "status": "processing",
  "poll_url": "https://apis.fotohub.app/v1/ai/generate/music/3f9c2a1e-6c1b-4f51-9a0e-2b7d6f0c9a11"
}
```

The answer also carries the billing fields, with the price charged in `cost_usd`.

Poll every few seconds with `GET /v1/ai/generate/music/{job_id}` (sound effects: `GET /v1/ai/generate/sfx/{job_id}`),
up to 60 requests a minute. Polling is free.

| `status` | Meaning |
|---|---|
| `processing` | Still generating. |
| `completed` | `audio_url` is in the answer, with `title` and `duration` where the model reports them. |
| `failed` | `error` says why; `refunded` says whether the charge is already back. A charge not yet back is returned automatically. |

Send `"wait": true` to have the request wait up to 55 seconds and answer `200` with the finished result; a longer
job still answers `202`, so handle both.

Send `X-Idempotency-Key`: if the connection drops, repeat the same request with the same key and you get the same
job (or `409` while it is being accepted), charged once.

---

## Sound Effects

### Endpoint

```
POST /v1/ai/generate/sfx
```

**Billing:** $0.040193 per request without `model`, whatever the duration.

### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `prompt` | string | **Yes** | — | Source, environment and character of the sound. |
| `duration` | integer | No | `5` | Seconds, at most 30. |

### Response

```json
{
  "cost_usd": 0.040193,
  "currency": "USD",
  "billing": { "cost_usd": 0.040193, "balance_usd": 12.36, "currency": "USD" },
  "audio_url": "https://s1.fotohub.app/storage/v1/object/sign/api-generations/..."
}
```

### Example

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")
sfx = client.generate_sfx("a heavy wooden door closing in a stone hall", duration=5)
print(sfx["audio_url"])
```

### Producer sound-effect models

`elevenlabs-sfx-v3` ($0.002402 per second) makes a sound from `prompt` with `duration` 1-30 seconds. `kling-sfx`
($0.042993 per request) makes a sound from `prompt`, or adds sound to a clip of `video_url` (3-20 s, from
`start_seconds`). With `video_url` you may also send `duration` (3-20 s of the clip), `bgm_prompt` and `asmr_mode`.
These models run as [jobs](#jobs): `202` with a `job_id`, then `GET /v1/ai/generate/sfx/{job_id}`.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/sfx" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "elevenlabs-sfx-v3", "prompt": "rain on a tin roof", "duration": 5}'
```

---

## Text-to-Speech

### Endpoint

```
POST /v1/ai/generate/speech
```

### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `text` | string | **Yes** | — | Text to synthesize. Limit per model, see below; over it is a `400` before billing. |
| `model` | string | No | `grok` | See the table below. |
| `voice_id` | string | No | model default | `grok`: a [voice name](#grok-voices). Required for MiniMax speech. |
| `language` | string | No | per model | e.g. `pl`, `en`, `de`. |
| `speed` | number | No | `1.0` | 0.5-2.0. |

### Pricing

Per 1000 characters, proportional above the first 1000, which are always charged in full.

| `model` | USD per 1000 characters | Max characters |
|---------|------------------------:|---------------:|
| `grok` | $0.015 | 5000 |
| `ida-voice` | $0.03 | 1200 |
| `azure-voice` | $0.03 (HD voices, the default) or $0.015 (standard voices) | 3000 |
| `elevenlabs` (= `elevenlabs-multilingual-v2`), `elevenlabs-v3`, `elevenlabs-v4` | $0.120083 | 3000 |
| `elevenlabs-flash-v2.5`, `elevenlabs-v4-turbo` | $0.060783 | 3000 |
| `minimax-speech-2.8-hd` | $0.120083 | 3000 |
| `minimax-speech-2.8-turbo` | $0.072643 | 3000 |

A longer ElevenLabs or MiniMax text is spoken in parts, cut after a sentence, and comes back as one recording with one charge. If any part fails, nothing is charged. Allow up to 100 seconds for the answer. A Chinese, Japanese, Korean or Thai character counts as three towards the 3000; the price is per character as written.

When the recording fails, `detail` says why: `422` the provider's content filter refused the text, `503` the provider is busy or the model is unavailable, `424` anything else on the provider's side. None of them is charged.

Two older names still work: `google` runs `grok`, and `ida-voice-pro` runs `ida-voice`. The answer then carries the engine that ran in `model` and your value in `requested_model`. An unknown value is a `400` with `code: model_not_found`.

### Grok voices

The 26 Grok voices are multilingual; the default is `eve`.

**Female:** `ara`, `carina`, `celeste`, `eve`, `iris`, `luna`, `lux`
**Male:** `altair`, `atlas`, `castor`, `cosmo`, `helios`, `helix`, `kepler`, `leo`, `lumen`, `naksh`, `orion`, `perseus`, `rex`, `rigel`, `sal`, `sirius`, `ursa`, `zagan`, `zenith`

### Response

```json
{
  "model": "grok",
  "cost_usd": 0.015,
  "currency": "USD",
  "audio_url": "https://s1.fotohub.app/storage/v1/object/sign/api-generations/...",
  "format": "mp3",
  "voice": "eve",
  "characters_processed": 61
}
```

The answer also has a `billing` block.

### Example

::: code-group

```python [Python]
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")
speech = client.generate_speech("Witaj w FOTOhub!", model="grok", voice_id="eve", language="pl")
print(speech["audio_url"])
```

```typescript [TypeScript]
import { FotoHub } from "fotohub";

const client = new FotoHub({ apiKey: "YOUR_API_KEY" });
// Without `model` the engine is grok.
const speech = await client.generateSpeech({ text: "Witaj w FOTOhub!", language: "pl" });
console.log(speech.audio_url);
```

```bash [cURL]
curl -X POST "https://apis.fotohub.app/v1/ai/generate/speech" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "grok", "text": "Witaj w FOTOhub!", "voice_id": "eve", "language": "pl"}'
```

:::

---

## Text-to-Speech (Polly)

```
GET  /v1/ai/tts/polly/voices?language=pl-PL
POST /v1/ai/tts/polly/synthesize
```

**Billing:** $0.016 per 1000 characters, at least 1000 characters per request. The answer is the audio itself (binary), with `X-Cost-USD` and `X-Characters` headers.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `text` | string | required | Up to 10,000 characters, plain or `<speak>` SSML. |
| `voice_id` | string | `Ola` | From the voices list. |
| `engine` | string | `neural` | `neural`, `generative` or `standard`, as the voice supports. |
| `output_format` | string | `mp3` | `mp3`, `ogg_vorbis` or `pcm`. |
| `language_code` | string | — | e.g. `pl-PL`. |

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/tts/polly/synthesize" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text": "Witaj w FOTOhub!", "voice_id": "Ola"}' \
  --output speech.mp3
```

---

## Text-to-Speech (GPT Audio 1.5)

Speech with free-form style instructions.

```
POST /v1/ai/generate/speech/gpt
```

**Billing:** by tokens: $2.50 per 1M input tokens and $100 per 1M output (audio) tokens.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `text` | string | required | Up to 10,000 characters. |
| `voice` | string | `alloy` | `alloy`, `ash`, `ballad`, `coral`, `echo`, `fable`, `nova`, `onyx`, `sage`, `shimmer`, `verse`. |
| `instructions` | string | — | e.g. "Speak calmly, like an audiobook narrator". |

The answer has `audio_url`, `transcript`, `voice`, `format` (`wav`), `usage` and the billing fields.

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/generate/speech/gpt" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text": "Welcome to FOTOhub.", "voice": "nova", "instructions": "warm and relaxed"}'
```

---

## Speech-to-Text (Transcription)

### Endpoint

```
POST /v1/ai/transcribe
```

**Billing:** per started minute of input audio: $0.006 (default) or $0.001667 (`grok`).

### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `audio_url` | string | **Yes** | — | Public HTTPS URL of an audio or video file, up to 200 MB and 240 minutes. |
| `model` | string | No | default | `grok` adds a start and end time for every word. |
| `language` | string | No | `auto` | Source language. |

The endpoint transcribes in the source language. It has no translate, dub or speaker-labelling mode.

### Response

```json
{
  "model": "default",
  "cost_usd": 0.012,
  "currency": "USD",
  "text": "Dzień dobry, chciałbym zamówić projekt...",
  "language": "pl",
  "duration": 95.2,
  "minutes_billed": 2
}
```

#### Grok transcription

With `model: "grok"` the answer has a `words` array:

```json
{ "words": [ { "text": "Transkrypcja", "start": 0.08, "end": 0.88 } ] }
```

### Example

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")
result = client.transcribe("https://example.com/meeting.mp3", language="pl")
print(result["text"])
```

---

## Stems, mastering and dubbing

These take an API key and a public HTTPS `audio_url`.

| Endpoint | Body | Price |
|----------|------|-------|
| `POST /v1/audio/stems` | `audio_url`; `model` (`htdemucs` default, `htdemucs_ft`, `htdemucs_6s`); `two_stems` (`vocals`, `drums`, `bass`, `other`) | $0.107181, double above 120 s |
| `POST /v1/audio/master` | `audio_url`; `preset` (`balanced`, `loud`, `dynamic`, `warm`, `bright`, `podcast`, `streaming`); `target_lufs`, `remove_noise`, `enhance_stereo`, `output_format` (`wav`, `mp3`, `flac`) | $0.053591 |
| `POST /v1/audio/dub` | `segments` (`start`, `end`, translated `text`), `language`, and `builtin_voice` (for example `en_f1`, `en_m1`, `pl_f1`, `de_f1`) | $0.107181 per started 20 segments |

Stems and mastering wait up to 90 seconds and then answer with `job_id` and `status`; poll
`GET /v1/audio/stems/{job_id}` or `GET /v1/audio/master/{job_id}`. A job that fails after that window is not refunded
automatically, so contact support.

```bash
curl -X POST "https://apis.fotohub.app/v1/audio/stems" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"audio_url": "https://example.com/song.mp3", "two_stems": "vocals"}'
```

---

## Dubbing Pipeline

### Workflow

1. Transcribe the source with `POST /v1/ai/transcribe` and `model: "grok"` (word times).
2. Translate the lines with [`POST /v1/ai/chat/completions`](/api/chat-llm).
3. Voice the translated lines with `POST /v1/audio/dub`.

### Example

```bash
curl -X POST "https://apis.fotohub.app/v1/audio/dub" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "language": "en",
    "builtin_voice": "en_f1",
    "segments": [
      {"start": 0.0, "end": 3.2, "text": "Good morning, I would like to order a design."},
      {"start": 3.4, "end": 6.0, "text": "It is for my company."}
    ]
  }'
```

The answer has `output_url`, `duration` and `segments`. Segments must be in order and must not overlap.

---

## Gemini Generative TTS (Vertex AI)

Gemini speech is switched off. `GET /v1/ai/tts/gemini/models` and `GET /v1/ai/tts/gemini/voices` answer with empty lists and `"available": false`; `POST /v1/ai/tts/gemini/synthesize` answers `410` without charging. Use `POST /v1/ai/generate/speech` instead.

---

## Azure Speech Neural TTS

A large catalogue of neural voices with SSML, style, rate and pitch control.

```
GET  /v1/ai/tts/azure/voices?language=pl-PL
POST /v1/ai/tts/azure/synthesize
```

**Billing:** $0.03 per 1000 characters for HD voices, $0.015 for standard ones, at least 1000 characters per request. Each voice in the list has a `tier`: `hd` or `std`. The default voice of every language is `hd`; `pl-zofia` and `pl-marek` are `std`. The answer is the audio itself, with `X-Cost-USD` and `X-Characters` headers.

| Field | Default | Description |
|-------|---------|-------------|
| `text` | required | Plain text or `<speak>` SSML, up to 50,000 characters. |
| `voice_id` | `pl-harper` | From the voices list. |
| `output_format` | `audio-24khz-96kbitrate-mono-mp3` | |
| `style`, `rate`, `pitch` | —, `0%`, `0%` | e.g. `cheerful`, `+10%`, `-2st`. |

```bash
curl -X POST "https://apis.fotohub.app/v1/ai/tts/azure/synthesize" \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text": "Cześć! Twoje zamówienie jest gotowe.", "voice_id": "pl-harper"}' \
  --output order.mp3
```

---

## Error Responses

| Status | Meaning |
|--------|---------|
| `400` | Invalid parameters, unknown model or voice, unreachable or oversized media. Nothing is charged. |
| `402` | The wallet does not cover the request (`required_usd`, `balance_usd`, `shortfall_usd`, `topup_url`). |
| `410` | The model is switched off. |
| `429` | Rate limit; wait for `Retry-After`. |
| `424` | The engine failed. The charge is reversed; the message says so. |

## Related APIs

- [Voice Cloning](/api/voice-cloning)
- [Voice Agents](/api/voice-agents)
- [Realtime Voice](/api/realtime-voice)
- [Shorts & Clips](/api/shorts-clips)
