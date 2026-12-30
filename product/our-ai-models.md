# Our AI Models

FOTOhub's own models and AI services that you can call from the API. Prices are in USD from your prepaid
wallet; the live list is [`GET /v1/models`](https://apis.fotohub.app/v1/models) and the live price table is
[`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing).

## Gabriel

Gabriel is FOTOhub's orchestrator: it classifies a request, suggests a model and improves prompts. Calling
Gabriel is free; you pay for the generation you run afterwards.

```
POST https://apis.fotohub.app/v1/ai/gabriel
POST https://apis.fotohub.app/v1/ai/gabriel/stream
POST https://apis.fotohub.app/v1/ai/gabriel/suggest
POST https://apis.fotohub.app/v1/ai/gabriel/recommend
```

See the [Gabriel API reference](/api/gabriel-ai).

## IDA Q Image 2

FOTOhub's own image model, `ida-q-image-2`. It renders text in images, takes a colour palette and layout
boxes, and can produce a transparent background. It is asynchronous: you submit and then poll.

| | |
|---|---|
| Sizes | `1K`, `HD`, `FULL` (up to 2048 x 2048) |
| Presets | `fast`, `balanced`, `max` |
| Price | $0.08 to $0.70 per delivered image |

See [IDA Q](/api/ida-q). The earlier `ida-q-image` model is switched off.

## IDA Voice

FOTOhub's text-to-speech voice, `model: "ida-voice"` on `POST /v1/ai/generate/speech`: $0.03 per 1,000
characters (a shorter text is charged as 1,000), up to 1,200 characters per request. Voice cloning is described in
[Voice Cloning](/api/voice-cloning).

## FOTOhub Music

`model: "fotohub-music"` on `POST /v1/ai/generate/music`. See [Music & Audio](/api/music-audio) for the
parameters and the other music models.

## FOTOhub AI chat

FOTOhub AI chat is offered through the models listed in [Models](/api/models#chat-and-llm-models).

## Infrastructure

Image and video analysis tools (segmentation, matting, background removal, inpainting, depth, OCR, face
detection, object tracking, video object removal) and textured 3D generation can be processed on GPU servers
in the United States. Check the [privacy policy](https://fotohub.app/privacy) before you send personal data.
