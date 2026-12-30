# Audio, speech & music quickstart

Separate endpoints, different billing units.

> Prerequisite: a key and a funded wallet — see the [Quickstart](/guides/quickstart).

## Billing units differ per endpoint

| Capability | Endpoint | Billed per | Price |
|---|---|---|---|
| Music | `POST /v1/ai/generate/music` | track | `fotohub-music` $0.107181 (double above 180 s) |
| Sound effects | `POST /v1/ai/generate/sfx` | request | $0.040193 |
| Speech | `POST /v1/ai/generate/speech` | 1000 characters (a shorter text is charged as 1000) | `grok` $0.015, `ida-voice` $0.03 |
| Transcription | `POST /v1/ai/transcribe` | started minute of input | $0.006 |

`GET /v1/pricing` is the live price list.

## Music

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/music \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "fotohub-music", "prompt": "warm lo-fi beat for a product demo", "duration": 30, "bpm": 90}'
```

The answer carries `audio_url`. `duration` is 10-300 seconds (at least 30 are rendered) and `bpm` 60-200; both are
checked before billing. `instrumental` is `true` by default.

[Producer music models](/api/music-audio#producer-music-models) such as `lyria-3` answer `202` with a `job_id` that
you poll.

## Sound effects

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/sfx \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "a heavy wooden door closing in a stone hall", "duration": 5}'
```

`duration` is capped at 30 seconds. The price is per request.

## Speech

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/speech \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text": "Dzień dobry, to jest test syntezy mowy.", "model": "grok", "language": "pl"}'
```

`grok` takes up to 5000 characters, `ida-voice` up to 1200. Over-length text is rejected before billing. ElevenLabs,
MiniMax and `azure-voice` models are listed in the [speech reference](/api/music-audio#text-to-speech).

## Transcription

```bash
curl -X POST https://apis.fotohub.app/v1/ai/transcribe \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"audio_url": "https://example.com/meeting.mp3", "language": "auto"}'
```

`model: "grok"` adds word-level timestamps.

## The same in Python

```python
from fotohub import FotoHub

client = FotoHub(api_key="YOUR_API_KEY")

print(client.generate_music("warm lo-fi beat", model="fotohub-music", duration=30)["audio_url"])
print(client.generate_speech("Hello from FOTOhub", model="grok", language="en")["audio_url"])
print(client.transcribe("https://example.com/meeting.mp3")["text"])
```

## Next

[Music & Audio reference](/api/music-audio) ·
[Voice Cloning](/api/voice-cloning) ·
[Voice Agents](/api/voice-agents)
