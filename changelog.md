# Changelog

Track new models, features, and improvements to the FOTOhub API.

---

## January 2027

### Try-on with fewer images than ordered <Badge type="info" text="UPDATED" />

- **The price of a missing image comes back by itself.** A try-on with `num_images` of 2 to 4 that completes with fewer images gives back the price of the missing ones, to your wallet or your plan credits.
- **`GET /v1/ai/tryon/{job_id}` says so** with `num_images_requested`, `num_images`, `refunded_usd`, `refunded_credits` and `refund_pending`. The fields are there only when an image is missing. See [Fewer images than ordered](/api/tryon#fewer-images-than-ordered).

### Deleting photos, buckets and albums: `409` while a client order is open <Badge type="info" text="UPDATED" />

- **`DELETE /v1/photos/{id}`, `/v1/buckets/{id}` and `/v1/albums/{id}` answer `409`** while a client order is open; photos and buckets also while an album with them is for sale. Nothing is deleted, and `message` says what to do first.
- **`503` `not_deleted`** for a photo or a bucket means the check could not be made and nothing was deleted. Send the request again. See [Deleting photos, buckets and albums](/api/storage#deleting-photos-buckets-and-albums).

### Shorts: steps work on a job, clearer charges and refunds <Badge type="warning" text="CHANGED" />

- **Pipeline steps name a job.** `POST /v1/shorts/ingest` takes `video_url` and returns a `job_id`; `transcribe`, `detect-scenes`, `generate-clips`, `captions`, `reframe` and `render` take that `job_id`. [Pipeline REST API](/api/shorts-clips#pipeline-rest-api).
- **YouTube links are refused** with `400` and nothing is charged. Send a direct https link to the file.
- **A failed job is refunded automatically, once**, usually within about 10 minutes. `GET /v1/shorts/clips/{job_id}` and `GET /v1/shorts/jobs/{job_id}` show it in `billing`.
- **Cancelling** a job that has delivered no clip refunds it within about 6 hours; with a clip delivered it stays paid for. A finished job answers `409`. [What was charged](/api/shorts-clips#what-was-charged-and-what-came-back).
- **MCP `cancel_shorts_job`**: `refund` is now the text `only_if_no_clip_was_rendered` instead of `false`.

### Store events, signed storage headers, `refunded` on video jobs <Badge type="info" text="UPDATED" />

- **Store events are sent to public `https` addresses only.** `POST /v1/commerce/connections` with another `callback_url` connects the store without it and says so in `notice`. See [Webhooks](/integrations/commerce-bridge#webhooks).
- **Storage: a header that tells the storage what to do** (`x-amz-copy-source`, `x-amz-acl` and the like) must be part of the signature. Without it, the request gets `403` `AccessDenied`, and the message names the header.
- **`GET /v1/ai/generate/video/{job_id}`**: once the charge of a failed video is back, every later poll says `"refunded": true` too.

### Load balancer and Auto Scaling calls are switched off <Badge type="warning" text="CHANGED" />

- **`/compute/v1/load-balancers`, `/target-groups`, `/auto-scaling`, `/security-groups`, `/vpcs` and `/subnets`** answer `403`. Instances, disks, snapshots, DNS and alarms work as before. [Balance and scale with your own instances](/compute/load-balancing-autoscaling).

## December 2026

### Voice sessions are not available <Badge type="warning" text="REMOVED" />

- **`POST /v1/voice/sessions` and `POST /v1/voice/agents/{agent_id}/sessions`** answer `410` with the code `voice_sessions_unavailable` and charge nothing.
- **[Voice agents](/api/voice-agents) are kept:** listing, reading, creating, editing and deleting them works as before.

### More calls can be repeated safely <Badge type="info" text="UPDATED" />

- **`X-Idempotency-Key` now also works on** `/v1/vision/*`, `/v1/upscale/*`, `/stability/*`, `/v1/embeddings`, `/v1/search/web`, `/v1/ai/tts/*` and `/v1/storage/s3/buy`. A repeat with the same key gets the first answer and is not charged again. Without the header nothing changes.
- **Speech from `/v1/ai/tts/*` is replayed** as the same recording.
- **Large answers are replayed too.** When one can no longer be kept, the repeat gets `410` `answer_not_kept` instead of `409`. See [Idempotency Keys](/api/errors#idempotency-keys).

### Object tracking checks the order before the charge <Badge type="info" text="UPDATED" />

- **`POST /v1/vision/track` follows what one description names.** Send one text in `prompts` and place one order for each further object: of several texts only the last one was followed. More than one, or an empty one, is now a `422`, and nothing is charged.
- **An order that cannot work is refused with a sentence**, and your wallet is not charged: `422` when the file cannot be read as a video, when `start_frame` lies after the end of the video, or, for `POST /v1/vision/remove-object`, when the masks cannot be read or their number differs from the number of frames.
- **`503` with `Retry-After`** means that there is no room for the order at the moment. Send it again after that many seconds; it was not charged.

### Calls interrupted by a restart <Badge type="info" text="UPDATED" />

- **A call our service was restarted in the middle of** no longer keeps its `X-Idempotency-Key` "in progress" for a day. A repeat gets `409` `order_outcome_unknown`: check your results first. If the result is not there, order it again with a new key; the old one stays taken for its 24 hours, so that no automatic retry pays twice. See [Idempotency Keys](/api/errors#idempotency-keys).
- **A failed sound, speech or music call that left nothing behind** says so with `X-Order-Outcome: failed` and can be repeated right away.
- **Plan credits taken for a call without a result** come back by themselves, usually within minutes. When our billing system cannot be asked about your credits, the call gets `503` `charge_not_sent` and nothing is charged; repeat it after `Retry-After`.
- **Fewer images than ordered:** the part that goes back is shown in plan credits as well, in `refunded_credits`.

### Seedance with a source video <Badge type="info" text="UPDATED" />

- **Price:** on every Seedance 2.0, 2.5 and 2.6 model the seconds of the clips in `reference_videos` count as well as the seconds of the result, together at least 5/3 of the result. A 5-second render at 720p on `seedance-2-0-pro` from a 5-second source costs $0.93267. See [the example](/api/video-generation#extend-an-existing-video).
- **We measure the clips** before the charge; `reference_video_durations` is only read by the estimate. A clip that is too short, too long, over 200 MB or unreadable is refused and nothing is charged.
- **`model` can be left out** of `POST /v1/ai/generate/video`: the default is `seedance-2-0-mini`.

### Store jobs <Badge type="info" text="UPDATED" />

- **`upscale`, `description`, `alt_text` and `complete_listing` work again** in the [Commerce Bridge](/integrations/commerce-bridge#job-kinds) and in the store plugins.
- **A listing that cannot be finished** delivers the parts that were made, and `retry-failed` makes only the missing one. See [items delivered in part](/integrations/commerce-bridge#items-delivered-in-part).
- **`recolor`** is refused when the job is submitted (`422 kind_unavailable`). Use [`POST /v1/images/instruct-edit`](/api/image-editing#instruction-edit-extend-and-variations) with `preset: "recolor"`.

### ElevenLabs speech up to 3000 characters <Badge type="info" text="UPDATED" />

- **[Speech](/api/music-audio#pricing) with an ElevenLabs or MiniMax model** takes 3000 characters per request; a Chinese, Japanese, Korean or Thai character counts as three towards this limit, not in the price. Texts above roughly 600 characters used to fail with ElevenLabs v4. Prices have not changed.
- **A failed recording says why:** `422` the text was refused by the provider's content filter, `503` the provider is busy or the model is unavailable, `424` the provider failed. As before, a failure is not charged.

### Store jobs always finish <Badge type="info" text="UPDATED" />

An item that was interrupted on our side is taken up again by itself, without a second charge. Product Shot jobs are brought up to date every 30 seconds until their last image is delivered or refunded.

### Empty answers cost nothing <Badge type="info" text="UPDATED" />

- **Chat:** a completion without text and without a tool call has `cost_usd: 0`, streamed or not. This covers the first ten such answers of an account in a day (UTC), together with recordings without a word in them; further ones are charged as usual.
- **Images, edits, image analysis, better prompts, 3D, speech, dubbing and transcription:** when the model returns nothing, the answer is a [`424`](/api/errors) and your wallet is not charged. A recording without a word in it counts as nothing too.
- **Store jobs:** an order whose result never reached the store is [given back](/integrations/commerce-bridge#items-delivered-in-part).

### One price in every list <Badge type="info" text="UPDATED" />

`GET /v1/models`, `GET /v1/billing/pricing` and `POST /v1/billing/estimate` now show the price that is charged, the same as `GET /v1/pricing`. No charge has changed.

- **[`GET /v1/billing/pricing`](/api/billing#get-v1-billing-pricing)** no longer converts an old catalogue at the exchange rate of the day. Names that are not sold say `available: false`.
- **[The estimate](/guides/pricing#_1-estimate-before-you-spend)** knows minimums, started blocks, HD voices and the length a video model really renders.

### Prices, estimates and Hunyuan 3D 3.6 (30 December 2026) <Badge type="info" text="UPDATED" />

**Price list.** The `stability_*` rows of `GET /v1/pricing` now show the price that is charged, and the retired tools are gone from the list. For speech, stems, dubbing and Remove Object Pro a `billing` object says how a request is measured: block size, minimum, rounding and the price above a threshold. What you pay has not changed. See [When a request costs more than one unit](/guides/pricing#when-a-request-costs-more-than-one-unit).

**Cost estimates.** `sufficient` in `POST /v1/billing/estimate` is `true` only when every operation has a price and your balance covers the total. A batch with an operation that has no price used to answer `true` for any balance above zero; it now answers `false` when the priced operations alone cost more than the balance, and `null` (not known) when they fit. `null` already meant that the balance could not be read. No field was added or removed. See [the three values](/api/billing#post-v1-billing-estimate).

**`hunyuan-3d-3.6`** joins `hunyuan-3d-3.1` at the same prices: $0.846154, geometry only $0.384615, texture for your own mesh $0.461538. On `POST /v1/ai/generate/3d/hunyuan` send `"version": "3.6"`; without it 3.1 runs. Any `face_count` from 3,000 to 1,500,000, up to 8 views, PBR materials and, for textures, `keep_uv`. See [Hunyuan 3D](/api/3d-generation#hunyuan-3d-3-1).

**Prices corrected in these pages.** They showed a figure (in brackets) that was not the one charged:

- **Speech:** ElevenLabs multilingual, v3, v4 and MiniMax 2.8 HD cost $0.120083 per 1,000 characters (the [models](/api/models#text-to-speech-tts) page said $0.10), the ElevenLabs flash and turbo models $0.060783 ($0.050617), MiniMax 2.8 Turbo $0.072643 ($0.060494). Every speech request is charged as at least 1,000 characters. HD voices of `azure-voice` cost $0.03, and its default voices are HD.
- **Prompt enhancement** costs $0.0025 per request ($0.0001).
- **Source video on `seedance-2-5`:** the seconds of the source clip are charged as well, so an edit is usually not cheaper than a fresh render: 30 seconds at 720p from a 30-second source cost $8.300160 ($4.152960). See [the example](/api/video-generation#extend-an-existing-video).
- **UGC Studio:** a render is charged per delivered scene, about $2.35 for 30 seconds at 720p. The former table with flat prices and a batch discount was wrong. See [cost structure](/api/ugc-studio#unit-economics-cost-structure).
- **Commerce Bridge:** `image_edit` costs $0.023663 ($0.04).
- **When a request costs more than one unit:** [one list](/guides/pricing#when-a-request-costs-more-than-one-unit) of minimums, started blocks and doubled rates.
- **Retired image tools:** the eight former `/stability/*` tools that answer `410`, each with its [replacement](/api/image-editing#image-studio-stability-ai-tools).

### Documentation checked against the live API <Badge type="tip" text="NEW" />

- **Models:** every id in these pages was compared with the API. Models that are switched off are gone from tables and examples. The live list is [`GET /v1/models`](https://apis.fotohub.app/v1/models); it is the only place that says how many models there are.
- **SDKs:** the [TypeScript](/sdk/typescript) page describes the version on npm (1.10.0) and the [Python](/sdk/python) page the version on PyPI (1.14.3). [PHP](/sdk/php) and [Go](/sdk/go) show plain HTTPS calls, because there is no package for them.
- **n8n and Zapier:** the pages use the built-in HTTP and webhook steps. See [n8n](/integrations/n8n).
- **For tools and assistants:** [openapi.json](https://docs.fotohub.app/openapi.json), [llms.txt](https://docs.fotohub.app/llms.txt) and [llms-full.txt](https://docs.fotohub.app/llms-full.txt).
- **Removed:** endpoints that never existed, among them the FH Claw page and the face routes of the brand recipe.

### Producer models in the API <Badge type="tip" text="NEW" />

- Google, Kling AI, MiniMax, PixVerse, Hunyuan, Sand AI, Vega, Midjourney, Mureka and ElevenLabs models for images, video, avatar, lip sync, motion control, music and sound effects. See [Producer models](/api/models#producer-models) and their [prices](/guides/pricing#producer-models).

### Seedream 5.5 and Seedance 2.6 <Badge type="tip" text="NEW" />

- **`dola-seedream-5-5-261028`** (aliases `seedream-5-5`, `seedream-5.5`): $0.02 (1K/1.5K), $0.035 (2K, default) or $0.079 (3K/4K) per image, plus $0.008 per reference image, up to 10.
- **`seedance-2-6`**: 720p, 1080p and 4K video, 4-30 s; 5 seconds cost $1.2636 / $3.1104 / $5.0544.

### Delivery to your bucket: retries, refunds, unique keys, SDK `output` <Badge type="tip" text="NEW" />

- **Failed delivery is reported and refunded.** A generation sent to your bucket is retried (up to 4 attempts). If it still fails, `delivery.status` becomes `failed` with an `error_code`, the generation charge is refunded through that generation's normal refund (`refunded: true`), a new `delivery.failed` webhook is sent, and the file stays at its result URL. New endpoint `GET /v1/deliveries/{id}` returns the final status; `delivery` also gains `id`, `job_id`, `error_code`, `error`, `refunded` and `attempts`. See [When delivery fails](/guides/bucket-delivery#when-delivery-fails).
- **A request `output` bucket is checked before you pay.** An `output.bucket` that does not exist, is not yours or is not active is refused with `409 bucket_unavailable`; nothing is generated or charged. Video from every provider, virtual try-on and speech now also refund a failed delivery automatically.
- **Keys never collide.** A path template with no unique part gets `-<job_id>` appended before the extension instead of failing on an existing object.
- **Bucket prepayment.** The amount taken when you buy an S3 bucket in `wallet` mode is a prepayment: the bucket's hourly charges use it first, and the unused remainder is refunded when you delete the bucket (`reservation_remaining_usd`, `reservation_refunded_usd`). See [Billing modes](/api/storage#billing-modes).
- **Revoked bucket keys stop working at once** — the next request gets `403 AccessDenied` (the same answer as any failed signature, so keys cannot be probed). Deleting a photo bucket also revokes its bucket keys.
- **Presigned URLs are SigV4 only.** Legacy SigV2 links (`s3cmd signurl`) are not supported; use `aws s3 presign` or an S3 SDK presigner.
- **Multipart copy with checksums.** `UploadPartCopy` now returns the part checksum, so the default multipart flow of current S3 SDKs that mixes uploaded and copied parts completes without workarounds.
- **SDK 1.14.2** (Python and TypeScript): `output` on every generation method that accepts it, typed `Delivery`, and `get_delivery` / `getDelivery`.

### GPT-6 chat models <Badge type="tip" text="NEW" />

Three GPT-6 models join the chat catalog. They are better than GPT-5.6 in our tests and cost less per token:

| Model | ID | Input / output $ per 1M tokens |
|-------|-----|-------------------------------|
| GPT-6.2 Sol (best quality) | `gpt-6.2-sol` | 2.00 / 10.00 |
| GPT-6.1 Terra (strong, low price) | `gpt-6.1-terra` | 1.00 / 5.00 |
| GPT-6 Luna (fastest, cheapest) | `gpt-6-luna` | 0.10 / 0.50 |

- They work on every chat endpoint (`/v1/ai/chat/completions` with streaming and tools, `/v1/ai/chat/claude`, `/v1/ai/agent`) and are listed by `GET /v1/models`.
- The GPT-5.6 and GPT-5.4 IDs keep working, and the default model is unchanged (`gpt-5.6-terra`).
- **Photo search is back.** The embedding endpoints under `/search` (embed, index, index-all, query) answer again.

### Chat models are now GPT-5.6 and GPT-5.4 <Badge type="warning" text="BREAKING" />

The chat catalog is five models, billed per token:

| Model | ID | Input / output $ per 1M tokens |
|-------|-----|-------------------------------|
| GPT-5.6 Sol (most capable) | `gpt-5.6-sol` | 5.00 / 30.00 |
| GPT-5.6 Terra (balanced) | `gpt-5.6-terra` | 2.00 / 12.00 |
| GPT-5.6 Luna (fast, cheapest) | `gpt-5.6-luna` | 0.20 / 1.20 |
| GPT-5.4 | `gpt-5.4` | 2.50 / 15.00 |
| GPT-5.4 mini | `gpt-5.4-mini` | 0.75 / 4.50 |

- **Removed:** Claude, Nova and every other former chat model. A request with `claude-*` or `nova-*` returns `400` with code `model_not_available` and the list of available models.
- **`gpt-4o` is redirected.** It is served and billed as `gpt-5.4`. The response `model` is `gpt-5.4`, with `requested_model: "gpt-4o"`. Responses can carry `served_model`, `requested_model` and `model_switch` when a redirect happened.
- **Streaming and tools.** `POST /v1/ai/chat/completions` now supports `stream: true` (OpenAI `chat.completion.chunk` events, a final usage chunk, then `data: [DONE]`) and `tools` / `tool_choice` (`message.tool_calls`, `finish_reason: "tool_calls"`).
- **Token-based chat.** `/v1/ai/chat/claude` takes the same IDs and default to `gpt-5.6-terra`.
- **Agent.** `/v1/ai/agent` and `/v1/ai/agent/stream` accept either `messages` or a `task` string, and default to `gpt-5.6-terra`.
- **Photo search.** The embedding endpoints under `/search` (embed, index, index-all, query) were briefly unavailable and returned `503` with `Retry-After`. They work again (see above).

---

## October 2026

### Confirmed prices, media URL checks, Kling V3 modes and IDA Q Image 2 <Badge type="warning" text="PRICE CHANGE" />

- **Confirmed prices.** `POST /v1/upscale/pro/video`, `POST /v1/video/upscale` with
  `"quality": "pro"`, and the AI video routes (`POST /v1/video/generations`,
  `/v1/video/avatar`, `/v1/video/dub`) take an optional `quote_credits`: the price your
  user accepted. If the price has moved, the start is refused with
  `409 price_changed`, carrying `quoted_credits` and `current_credits`, and nothing is
  charged. Re-quote, show, resend. Leaving the field out changes nothing. See
  [Confirmed prices](/api/billing#confirmed-prices).
- **Media URLs are checked before any charge.** A URL you pass for us to download or
  forward must be public `https` on port 443, with no credentials and a public host;
  anything else is refused with `400 url_blocked` and `field` naming the parameter. See
  [URL refused](/api/errors#url-refused-400).
- **Kling V3 video has two modes and a corrected price.** `kling-v3` and `kling-v3-omni`
  on `/v1/ai/generate/video` take `mode`: `standard` (default, 720p) at **$0.084/s** and
  `pro` (1080p) at **$0.112/s**; 5 s costs $0.42 / $0.56. `duration` is 5 or 10 seconds and
  `resolution` is ignored. These pages previously listed $0.077/s and up to 15 s. Image
  prices for the same ids are unchanged. See
  [Kling V3: mode and price](/api/video-generation#kling-v3-mode-and-price).
- **`PRICING_NOT_CONFIGURED`.** A video model whose price is missing on our side is
  refused, never billed at a guessed price: a refunded `424` with the code in the `detail`
  text for API keys, a `503` with `detail.code` over MCP (OAuth). See
  [Pricing not configured](/api/errors#pricing-not-configured-424-503).
- **IDA Q Image 2** (`ida-q-image-2`) is available on `POST /v1/ai/generate/image`:
  asynchronous, with size tiers, presets, styles, palettes, layout boxes and transparent
  backgrounds, priced per image by tier and preset (`GET /v1/pricing?model=ida-q-image-2`),
  with a documented table of queue refusals. **IDA Q 1.0** (`ida-q-image`) is billed per
  delivered image from the wallet; earlier pages listed it at $0.00. See [IDA Q](/api/ida-q).
- **New reference pages:** [Upscale Pro](/api/upscale-pro), [AI video](/api/ai-video),
  [Compute jobs](/api/compute-jobs), [Render](/api/render) and [CPU tools](/api/cpu-tools).

### `sora-2-pro` is 1080p-only and billed at 1080p

`sora-2-pro` always renders a 1080p frame (1920x1080, 1080x1920 or 1080x1080, chosen
by `aspect_ratio`), but a request with `"resolution": "720p"` or `"1024p"` used to be
billed that lower tier. Every `sora-2-pro` render is now billed what it renders,
**$0.70/s**, and the response (and `POST /v1/billing/estimate`) returns
`"resolution": "1080p"` with `"resolution_requested"` when you asked for something
else. The listed rate is unchanged.

### Character Studio, Product Shot, Video Edit by Chat and Music Edits <Badge type="tip" text="NEW" />

Four new APIs, all under the same key, all priced from the API itself and all **refunded when they fail**. They are rolling out in stages: until a feature is enabled for your account its routes answer `403 feature_disabled` and nothing is charged.

- **[Character Studio](/api/characters)** (`/v1/characters`). Create a person, mascot or product character from 1-5 photos (with a consent declaration) or from a description. FOTOhub AI builds an identity sheet, checks every view, and you generate with `character_id` in any image model that accepts reference images. A sheet with too few accepted views is refunded in full; the character-lock fee is charged only when the identity check accepts the image.
- **[Product Shot](/api/product-shot)** (`/v1/aiwave/product-shot`). A product photo on a studio or generated background, with the product's own pixels preserved, marketplace-compliant white backgrounds, 1:1 / 4:5 / 16:9 outputs, saved presets and **batches** with per-image charge, refund, retry and a results zip. **Background removal and the image review (a 768 px preview sent to an AI vision model) run in the United States**, so creating jobs needs a consent flag (`consent_us_processing` with the `consent_version` from `GET /config`).
- **[Video Edit by Chat](/api/video-edit)** (`/v1/aiwave/video-edit`). Sessions of plain-language edits on a selected range of a clip, with follow-ups, extensions, undo and revert. The edited range is spliced back into your original; the quote names the route and the billable seconds before you pay. The edited range is AI generated and the response carries the disclosure.
- **[Music Edits](/api/music-edit)** (`/v1/aiwave/music-edit`). Regenerate a section of a song, re-sing one lyric line, or get a soundtrack for a video or an image. Everything outside the edit stays sample-identical.

Both SDKs gain the same four namespaces in version **1.12.0**: `client.characters`, `client.product_shot` (with `.batches`), `client.video_edit`, `client.music_edit` in Python, and `client.characters`, `client.productShot`, `client.videoEdit`, `client.musicEdit` in TypeScript. Charged calls take a `request_id`; the SDKs generate one and re-send it on retries, so a timeout never bills twice.

- **Pricing while a feature is off.** `GET /v1/pricing?model=aiw-*` answers `404` while the feature is disabled (or the pricing snapshot is not loaded yet); retry later.
- **Prices are not listed in these pages.** Every `quote` returns the exact price for your account, and [`GET /v1/pricing`](/api/billing) lists the USD rates under the keys `aiw-character-create`, `aiw-character-lock`, `aiw-productshot-std`, `aiw-productshot-premium-fee`, `aiw-videoedit-s`, `aiw-music-edit` and `aiw-soundtrack`.
- **Processing locations are stated per feature.** Parts of Character Studio and Product Shot run in the United States and video edits run at provider partners outside the EU; results are stored in the EU. Do not describe these features as EU-only processing in your own copy.

---

## September 2026

### MAI-Image 2.5 Pro is priced from Microsoft's meter <Badge type="warning" text="BREAKING" />

`mai-image-2.5-pro` billed **$0.053** per image. That figure was an estimate: when
the model shipped, Microsoft published no price for the MAI-Image family — the
pricing page rendered `$-` and the retail price API exposed the meters under
letter codes only.

The meters are now published by name, and one render is
**$0.108544** — 2.05x the estimate:

| Meter | Rate | Per 1024x1024 image |
|---|---:|---:|
| Image 2.5 Pro image output | $106.00 / 1M tokens | 1024 tokens = **$0.108544** |
| Image 2.5 Pro image input *(edits only)* | $8.00 / 1M tokens | 1024 tokens = $0.008192 |
| Image 2.5 Pro text input | $5.00 / 1M tokens | ~$0.001 for a 200-token prompt |

Only the image-output leg is charged: the prompt costs less than the wallet's
smallest unit, and an edit is billed as a generation.

- **`mai-image-2.5-pro` now costs $0.108544 per image from the USD wallet.** If you
  hard-coded the old figure for forecasting, double it. `GET /v1/pricing` reports
  it as `verified: true` — the rate is Microsoft's own list price, not a
  conversion.
- **`mai-image-2.5` ($0.037) and `mai-image-2.5-flash` ($0.022) are unchanged**, as
  is the credit price of all three on fotohub.app.
- **The whole family still returns one image per request** and still caps at
  1,048,576 pixels, so the price is flat across `"1K"`, `"2K"` and `"4K"`.

Pick `mai-image-2.5` when you want the family's look at a third of the cost — Pro
buys photorealism, character consistency and spatial reasoning, and Microsoft
charges 2.9x for it.

### Story Studio scene renders are priced per model <Badge type="warning" text="BREAKING" />

`POST /v1/story/step/videos` starts one clip per storyboard frame — on any of nine
models, at any length from 3 to 15 seconds, for up to six scenes — and used to
charge one flat **$0.535906** for all of it. That figure covered a four-scene story
on `seedance-1-5` and nothing else: the same request consumes $4.66 on
`seedance-2-5`, and the largest one the route accepts (six 15-second scenes on 2.5)
consumes **$20.86**.

Scene renders are now billed at the provider's own rate — per model, per second,
per scene — from the same table [`/v1/ai/generate/video`](/api/video-generation)
bills from:

| `video_model` | Per 5 s scene | 4-scene story |
|---|---:|---:|
| `seedance-1-5` | 0.130680 | 0.522720 |
| `seedance-2-0-mini` *(default)* | 0.381150 | 1.524600 |
| `veo-3-1-fast` | 0.320000 | 1.280000 |
| `wan` / `happyhorse` | 0.500000 | 2.000000 |
| `seedance-2-0-fast` | 0.609840 | 2.439360 |
| `seedance-2-0-pro` | 0.762300 | 3.049200 |
| `veo-3-1` | 0.800000 | 3.200000 |
| `seedance-2-5` | 1.165230 | 4.660920 |

What to change in an integration:

- **`video_model` now decides your bill.** Read `cost_usd` off the step 4 response
  rather than assuming a fixed line item, and pick `seedance-1-5` if price is the
  constraint — it is 3x cheaper than the default and 9x cheaper than `seedance-2-5`.
- **`story_step_videos` is no longer a price key** and has left `GET /v1/pricing`.
  The ledger now labels each charge `story_step_videos:<model>`, so a charge names
  the model that caused it. `story_step` (0.267953), `story_regenerate` (0.160772)
  and `story_full` (1.607717) are unchanged.
- **A duration snaps down onto the model's own ladder.** `duration_per_scene: 5`
  on a Veo model is a four-second clip, billed as four seconds — Veo renders 4, 6
  or 8 and nothing else.
- **You are only charged for scenes that render.** A scene whose keyframe failed in
  step 3 is never submitted and never quoted; anything the provider refuses is
  refunded against the same operation the moment step 4 returns.
  `POST /v1/story/generate` charges its estimate up front and reports any refund in
  a new `event: billing` frame carrying `refunded_usd`, `scenes_rendered` and
  `scenes_requested`.
- **`POST /v1/story/step/poll-videos`** — new, free, and the only way to get real
  clip URLs out of the step path. Poll it until `pending` is `0` before calling
  step 5 or 6.

Nine models are now selectable (`seedance`, `seedance-2-0-mini`, `-fast`, `-pro`,
`seedance-2-5`, `seedance-1-5`, `veo-3-1-fast`, `veo-3-1`, `wan`, `happyhorse`).
`hailuo` is retired — still accepted so live integrations do not start failing, but
it renders on the default model. Full reference: [Story Studio](/api/story-studio).

---

## August 2026

### Wallet top-up packages & volume bonus <Badge type="tip" text="NEW" />

Twelve fixed top-up packages, and every one from $500 up pays a volume bonus in
**dollars credited to your wallet** — not credits, not a discount code.

| Pay | Bonus | Credited |
|---|---|---|
| $15 / $25 / $60 / $120 | — | same |
| $500 | +5% | $525 |
| $1,000 | +10% | $1,100 |
| $2,000 | +12% | $2,240 |
| $3,000 | +13% | $3,390 |
| $5,000 | +15% | $5,750 |
| $7,500 | +17% | $8,775 |
| $10,000 | +18% | $11,800 |
| $15,000 | +20% | $18,000 |

A custom `amount_usd` earns the same ladder — $2,500 lands on the $2,000 rung and
is credited $2,800. The bonus is floored to the cent, so the figure quoted before
checkout is never above the figure granted after it. Nothing expires: a topped-up
balance stays until you spend it.

Read the amount you actually received from **`total_credited_usd`** on the
`POST /v1/tiers/wallet/topup` response, not from what you paid. (On the catalog,
`GET /v1/billing/topup/packages`, the same figure per package is `total_usd` —
that one is a quote, not a receipt.) The catalog is public, needs no key, and
publishes the ladder itself as `bonus_tiers` alongside `min_usd: 10` and
`max_usd: 15000`. See
[Get Top-Up Packages](/sdk/typescript#get-top-up-packages).

::: warning Package slugs are not amounts
The four starter slugs are pre-USD names: `topup-50` is **$15**, `topup-100` is
**$25**, `topup-250` is **$60**, `topup-500` is **$120**. The `scale-*` slugs do
match their amounts (`scale-1000` = $1,000). Send the slug, never the amount, as
`package`.
:::

### API subscriptions retired <Badge type="warning" text="BREAKING" />

`POST /v1/tiers/subscribe` now answers **HTTP 410** for every tier, with
`use_instead: "POST /v1/tiers/wallet/topup"`. There is no paid API plan any more —
the API is prepaid in USD, and rate limits are derived from your wallet balance
and lifetime spend.

What this changes if you integrated against it:

- **`GET /v1/billing/plans`** returns `{"plans": []}`. Still a 200; simply nothing
  to iterate.
- **`GET /v1/tiers/compare`** no longer carries `price_monthly` or
  `monthly_credits` (they quoted PLN prices for plans nobody can buy). It now
  states `currency: "USD"`, `billing_model: "prepaid_wallet_usd"`,
  `subscriptions_retired: true`, and marks each row `purchasable: false` with an
  `upgrade_path` of `"wallet_topup"` or, for `sub-enterprise`,
  `"contact_sales"`.
- **`GET /v1/tiers/catalog`** still publishes its `subscriptions` array, because
  those rows are live **rate-limit definitions** for accounts that already held a
  `sub-*` tier. They are flagged `purchasable: false`, `legacy: true`.
- **`bonus_credits` → `bonus_usd`** on every top-up response. The field never
  described credits; the wallet has only ever been in dollars.
- **Out of funds is `402 insufficient_funds`**, carrying `required_usd`,
  `balance_usd`, `shortfall_usd` and `charged: false` — a 402 moves no money and
  calls no provider. See [402 Payment Required](/api/errors#_402-payment-required).

To raise your limits, fund the wallet.

::: tip Credit figures in older entries below
Entries before this one price models in **credits**. That is the fotohub.app web
app's unit and it does not apply to the API: an API call is charged in USD from
the prepaid wallet at the provider's own rate, 1:1. A key holding web-app credits
and a $0 wallet gets a 402. Current USD rates are on
[Model Pricing](/api/models).
:::

### Registered face deletion & retention <Badge type="tip" text="NEW" />

A registered virtual portrait (`POST /v1/ai/assets/register`) is biometric data,
and it can now be erased on demand instead of only being written, never removed:

- **`DELETE /v1/ai/assets/{asset_id}`** — deletes the face at the provider and
  records the erasure locally. Idempotent (`already_deleted: true` on a repeat
  call); `404` if the asset is not yours; `502` — safe to retry — if the
  provider delete failed, in which case nothing was recorded as deleted.
- **`retention_hours`** (optional, 1-8760) on `POST /v1/ai/assets/register` —
  the asset self-deletes once it elapses. A background sweep runs every 15
  minutes, so expiry is eventually consistent shortly after `expires_at`, not
  exact to the second. Omit it to keep the face until you delete it.
- **`GET /v1/ai/assets`** and **`GET /v1/ai/assets/{asset_id}`** now also
  return `retention_hours`, `expires_at`, and `purged_at`.

See [Managing registered faces](/api/video-generation#managing-registered-faces)
for the full reference and response shapes.

### Storage bucket region field <Badge type="tip" text="NEW" />

`POST /v1/buckets` and `PATCH /v1/buckets/:id` now surface `region` explicitly:

- `POST /v1/buckets` accepts an optional `region`, but **`"eu"` is the only
  value FOTOhub-managed storage accepts** (default when omitted) — these
  buckets are stored in `eu-central-1`. Anything else is a `400` pointing you
  at [output destinations](/guides/bucket-delivery) for residency outside the EU.
- `PATCH /v1/buckets/:id` rejects `region` outright with a `400`: it records
  where the bytes already live, and a bucket cannot be relabelled into a
  different region without moving the data.
- `GET /v1/buckets` and `GET /v1/buckets/:id` include `region` on every row.

This does not affect S3 Enterprise (`/v1/storage/s3/*`), which already
provisions real AWS buckets across 16 regions — see [Available Regions](/api/storage#available-regions).

### Seedance 2.5 <Badge type="tip" text="NEW" />

`seedance-2-5` — the longest single-request clip on the platform, and the first model
that takes an existing video as input.

- **4-30 seconds in one request** (every integer in range; nothing else reaches past 15s)
- **Native audio included** — the per-second rate is identical with audio on or off
- **480p / 720p**, 24 fps, `mp4` or `mov` output
- **14.5 credits/s at 720p, 6.4 at 480p** — a 30s 720p clip is 435 credits, a 5s 480p draft is 32
- **Video-to-video editing and extension** — attach a source clip and describe the change
- **Up to 30 image + 10 video + 10 audio references**, plus reusable `asset_ids` for face consistency

Note: 2.5 is not a superset of `seedance-2-0-pro`. It reaches 30 seconds but stops at
720p; 2.0 Pro reaches 4K but stops at 15 seconds. Pick per shot.

See the [Seedance 2.5 reference](/api/video-generation#seedance-2-5-—-long-clips-video-editing)
for the full parameter set, the task types that lock `aspect_ratio`/`duration`, and
editing examples. SDK support: `client.generate_seedance()` / `client.generateSeedance()`
handles submit + poll transparently.

---

## July 2026

### IDA Q 1.0 <Badge type="tip" text="NEW" />

FOTOhub's first proprietary image generation model, self-hosted on our own GPU infrastructure.

- **Top-5 worldwide** on the DesignArena Elo benchmark, ahead of Recraft, Krea 2, FLUX.2, Seedream, and Imagen 4 Ultra
- **Best-in-class text rendering** — clean headlines, labels, and signage
- **Native multilingual prompts** — automatic translation and scene restructuring for any input language, powered by FOTOhub's own prompt engine
- **Priced at 0.5 credits/request** (≈ $0.027 if billed from your USD wallet) — the cheapest image model in the catalog
- **Asynchronous by design** — single-GPU global queue, submit + poll pattern (30s–3.5min depending on resolution)
- **SDK support**: `client.generate_ida_q()` / `client.generateIdaQ()` in Python & TypeScript — handles submit + poll transparently

See the [IDA Q 1.0 API Reference](/api/ida-q) for full documentation.

### Veo 3.1, Veo 3.1 Fast, Gemini Omni Flash & Grok Video 1.5 <Badge type="tip" text="NEW" />

Four new video models added to the catalog:

- **`veo-3.1-generate-001`** ("Veo 3.1") — Google's highest-quality video model. Native audio, up to 4K resolution, last-frame + reference-image support. 12 credits/second.
- **`veo-3.1-fast-generate-001`** ("Veo 3.1 Fast") — Faster, lower-cost Veo 3.1 tier with native audio. 5 credits/second.
- **`gemini-omni-flash`** ("Gemini Omni Flash") — Native audio generated automatically on every clip, no separate surcharge tier. 6 credits/second.
- **`grok-imagine-video-1.5`** ("Grok Video 1.5") — The only generative video model with built-in lip-sync (portrait + script → talking head). 9 credits/second.

See the [Video Generation Models catalog](/api/models#video-generation-models) for full pricing across every provider.

### Gabriel AI Orchestrator <Badge type="tip" text="NEW" />

Full-featured AI orchestrator with natural language routing, prompt enhancement, and inline suggestions.

- **5 endpoints**: classify, stream, suggest, recommend, translate
- **Intelligent routing**: "make a photo of a cat" → image generation, "create a video" → video generation
- **Prompt enhancement**: model-aware prompt optimization (Seedream, Seedance, FLUX, WAN architectures)
- **Real-time suggestions**: <50ms autocomplete as you type
- **Proactive tips**: context-aware recommendations based on credits, brand state, and usage history
- **SDK support**: `client.gabriel_classify()` / `client.gabrielClassify()` in Python & TypeScript

### Usage & Analytics API <Badge type="tip" text="NEW" />

Real-time monitoring and cost analytics for all API operations.

- Per-model, per-endpoint, per-key cost breakdown
- Daily/weekly/monthly trend data
- Anomaly detection alerts
- Custom date range queries

### Seedance Video <Badge type="info" text="UPDATED" />

Next-generation Seedance video generation now available under the `seedance-2-0-pro` model ID:
- High-quality, cinematic output
- Fast turnaround for social-format clips
- Billed at 47 credits per 5-second segment

### Dola SeedDream 5.0 Pro <Badge type="info" text="UPDATED" />

Latest SeedDream variant with improved prompt following, better text rendering, and enhanced photorealism. 3 credits per image.

---

## June 2026

### Tier System v2 <Badge type="tip" text="NEW" />

Complete billing overhaul with wallet-based pricing:
- PAYG auto-resolution (free → developer → startup based on usage)
- Wallet with auto-topup
- Per-project hard spending limits
- 4-hour burst allowances
- Enterprise tier with custom SLAs

### Brand Assets System <Badge type="tip" text="NEW" />

Upload and manage brand assets (logos, colors, fonts) for brand-consistent AI generation.

### Veo 3.0 Improvements <Badge type="info" text="UPDATED" />

Improved temporal coherence for Google's Veo 3 video model. Note: this entry originally referred to "Veo 3.1" and listed a flat 15-credit generation cost — that was inaccurate. The real `veo-3.1-generate-001` (12 credits/second, native audio, up to 4K) shipped in July 2026; see the entry below.

---

## May 2026

### FLUX 2 Models <Badge type="tip" text="NEW" />

Full FLUX 2 lineup: Pro, Max, Flex, Klein 4B/9B. Best-in-class for artistic and creative generation.

### Grok Video & Image <Badge type="tip" text="NEW" />

xAI's Grok-powered generation models added to the catalog.

### Webhook System <Badge type="info" text="UPDATED" />

HMAC-SHA256 signed webhooks with 3x retry, exponential backoff, and delivery logs.

---

## Earlier

See the [full API reference](/api/getting-started) for comprehensive endpoint documentation.
