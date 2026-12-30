# Voice Cloning

Voice cloning is a feature of the [FOTOhub web app](https://fotohub.app), where the speaker's consent is collected before a voice is created. It is not offered as part of the documented public API, and the SDKs and the MCP server have no method for it.

Voice comparison, deepfake detection, voice forensics and emotion-vector speech are not offered on the API either.

## What to use on the API

| You want | Use |
|---|---|
| Speech from text with a ready-made voice | [`POST /v1/ai/generate/speech`](/api/music-audio#text-to-speech) |
| A translated voice track for a video | [`POST /v1/audio/dub`](/api/music-audio#stems-mastering-and-dubbing) with `builtin_voice` |
| A spoken conversation | [Voice Agents](/api/voice-agents) and [Realtime Voice](/api/realtime-voice) |

## Example

```bash
curl -X POST https://apis.fotohub.app/v1/ai/generate/speech \
  -H "Authorization: Bearer $FOTOHUB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "ida-voice",
    "text": "Hello from FOTOhub.",
    "language": "en"
  }'
```

The answer carries `audio_url` and `cost_usd`.
