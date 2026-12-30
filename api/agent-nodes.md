---
title: Agent Nodes Reference
description: Node types of the FOTOhub agent engine, their parameters and required connections, generated from the engine's node catalogue.
---

# Agent Nodes Reference

Node types you can put in an agent (workflow) spec. The live catalogue for your account, including your own custom nodes, is:

```bash
curl https://apis.fotohub.app/engine/v1/nodes \
  -H "Authorization: Bearer $FOTOHUB_API_KEY"
```

The response is `{"total": ..., "categories": {...}, "nodes": [...]}`; each node has `type`, `display_name`, `category`, `inputs`, `outputs`, `credentials` and `properties`. Optional query parameters: `category`, `subcategory`, `tag`. An API key needs the `compute` scope, or `catalog:read` to only read this list. There is no per-type lookup endpoint; filter the list on your side.

## Using a node

A node in a spec is `{"id", "type", "params"}`, plus optional `credentials` (slot name to connection id), `timeout_s`, `retry`, `continue_on_error`, `disabled`. Edges are `{"id", "source", "target"}` with optional `source_port` and `target_port`. See [Agents](/api/agents) for creating and running workflows.

```json
{
  "nodes": [
    {"id": "t", "type": "trigger.manual", "params": {}},
    {"id": "img", "type": "fotohub.image.generate",
     "params": {"model": "seedream-5-0-260128", "prompt": "a ceramic mug on a linen tablecloth"}}
  ],
  "edges": [{"id": "e1", "source": "t", "target": "img"}]
}
```

Data from earlier steps is available in parameters through <span v-pre>`{{ $json.field }}`</span> expressions.

For a `model` parameter use a public id from `GET https://apis.fotohub.app/v1/models`; the builder's drop-down may still list switched-off models. Ask `POST /engine/v1/workflows/estimate-cost` with `{"nodes": [...]}` for a credit quote before running.

To try one node without saving a workflow, `POST /engine/v1/nodes/test` with `{"type": "...", "params": {...}}`. It runs the real service and is charged; `"simulate": true` returns a mocked result at no cost.

## Triggers

### `trigger.manual`

Start this workflow manually from the dashboard or via API.

Parameters: `label` (string, default `Manual run`); `input_schema` (JSON).

### `trigger.schedule`

Fire this workflow on a cron schedule.

Parameters: `cron` (string, required, default `0 9 * * *`); `timezone` (choice, default `Europe/Warsaw`, one of `Europe/Warsaw`, `Europe/London`, `UTC`, `America/New_York`, `America/Los_Angeles`, `Asia/Tokyo`).

### `trigger.webhook`

Start this workflow on HTTP POST to a public URL.

Parameters: `path_label` (string); `method` (choice, default `POST`, one of `POST`, `GET`, `PUT`, `DELETE`); `require_hmac` (boolean, default `false`).

### `trigger.form`

Renders a public web form; submissions start a run.

Parameters: `title` (string, required, default `Submit`); `description_md` (string).

### `trigger.webhook_secure`

Webhook trigger with HMAC-SHA256 verification and IP filtering.

Parameters: `secret_key` (string, required); `signature_header` (string, default `X-Hub-Signature-256`); `timestamp_header` (string, default `X-FH-Timestamp`); `tolerance_s` (number, default `300`); `require_timestamp` (boolean, default `false`); `allowed_ips` (string, default `*`).

## Logic, data and control

### `logic.if`

Branch the flow on a condition.

Parameters: `condition` (string, required).

### `logic.switch`

Route to one of many branches by value.

Parameters: `value` (string, required); `cases` (JSON); `default_port` (string, default `default`).

### `logic.merge`

Combine multiple branches into one flow.

Parameters: `strategy` (choice, default `merge_objects`, one of `merge_objects`, `concat_arrays`, `wait_all`).

### `logic.delay`

Pause the run for N seconds.

Parameters: `seconds` (number, default `5`).

### `data.set`

Add or override fields on the data flowing through.

Parameters: `fields` (JSON); `keep_input` (boolean, default `true`).

### `data.filter`

Keep only items matching a condition (JMESPath).

Parameters: `items_path` (string, default `$.items`); `predicate_path` (string).

### `data.map`

Transform each item using a template.

Parameters: `items_path` (string, default `$.items`); `template` (JSON, default `{"id": "$.id", "name": "$.name"}`).

### `io.input_json`

Start the flow with a literal JSON object.

Parameters: `data` (JSON).

### `io.output_save`

Store a JSON or binary result to FOTOhub storage and record the URL.

Parameters: `bucket` (choice, default `agent-outputs`, one of `photos`, `videos`, `audio`, `documents`, `agent-outputs`); `path` (string); `public` (boolean, default `false`).

### `http.request`

Call any URL. Connection: `http_auth` (optional).

Parameters: `method` (choice, default `GET`, one of `GET`, `POST`, `PUT`, `PATCH`, `DELETE`); `url` (string, required); `headers` (JSON); `query` (JSON); `body` (JSON); `body_format` (choice, default `json`, one of `json`, `form`, `text`, `none`); `auth_type` (choice, default `none`, one of `none`, `bearer`, `basic`, `api_key`, `oauth2`); `basic_username` (string); `api_key_location` (choice, default `header`, one of `header`, `query`); `api_key_name` (string, default `X-API-Key`); `timeout_s` (number, default `30`); `max_attempts` (number, default `1`); `backoff_base_s` (number, default `0.5`); `max_response_bytes` (number, default `10485760`); `max_redirects` (number, default `5`).

### `code.js`

Run a JavaScript snippet in a Deno sandbox (no network/fs).

Parameters: `code` (string, required); `timeout_s` (number, default `10`).

### `code.python`

Run a Python snippet in a sandbox (NumPy, Pandas, Pillow available).

Parameters: `code` (string, required); `timeout_s` (number, default `30`); `memory_mb` (number, default `512`).

### `logic.approve`

Pause the run until a user explicitly approves or rejects, with SLA/escalation policy.

Parameters: `title` (string, required, default `Please review`); `message` (string); `timeout_hours` (number, default `24`).

### `logic.loop`

Execute downstream nodes once per item.

Parameters: `items_path` (string, default `$.items`); `max_iterations` (number, default `1000`); `mode` (choice, default `sequential`, one of `sequential`, `parallel`).

### `logic.parallel`

Fan the current payload out onto up to 4 branches to run concurrently.

Parameters: `wait_for` (number, default `0`).

### `data.aggregate`

Sum / avg / min / max / count over an array path.

Parameters: `items_path` (string, default `$.items`); `field_path` (string); `op` (choice, default `count`, one of `sum`, `avg`, `min`, `max`, `count`).

### `data.sort`

Sort items by a field.

Parameters: `items_path` (string, default `$.items`); `field_path` (string, required); `order` (choice, default `asc`, one of `asc`, `desc`).

### `data.unique`

Deduplicate items by a field.

Parameters: `items_path` (string, default `$.items`); `field_path` (string).

### `data.transform`

Apply any JMESPath expression to produce a new structure.

Parameters: `expression` (string, required).

### `logic.switch_expr`

Route by a free-form expression evaluated once.

Parameters: `value` (string, required); `map` (JSON).

### `control.human_approval`

Pause until a user approves or rejects, with SLA and escalation settings.

Parameters: `title` (string, required); `message` (string); `sla_minutes` (number, default `60`); `timeout_policy` (choice, default `auto_reject`, one of `auto_approve`, `auto_reject`, `escalate_webhook`); `escalation_webhook_url` (string); `notification_channel` (choice, default `slack`, one of `slack`, `discord`, `email`, `custom_webhook`); `timeout_hours` (number, default `24`); `auto_approve_on_timeout` (boolean, default `false`).

### `control.fallback_matrix`

Try a list of steps in order and return the first that succeeds.

Parameters: `attempts` (JSON, required); `trigger_on` (choice, default `any_error`, one of `any_error`, `rate_limit_only`, `timeout_only`, `server_error`).

### `control.dynamic_switch`

Route to one of three output ports or the default port by conditions.

Parameters: `variable_path` (string, default `status`); `case_1_value` (string); `case_2_value` (string); `case_3_value` (string).

### `control.parallel_gate`

Wait for parallel branches and merge their outputs.

Parameters: `sync_mode` (choice, default `wait_all`, one of `wait_all`, `wait_first`, `quorum`); `timeout_seconds` (number, default `60`); `allow_partial_failures` (boolean, default `true`).

### `control.loop_while`

Repeat processing with an iteration cap, exit condition and accumulated state.

Parameters: `condition_expr` (string); `max_iterations` (number, default `50`); `break_on_error` (boolean, default `true`); `accumulator_path` (string, default `results`).

### `control.smart_router`

Route by keyword matching on the prompt.

Parameters: `user_input_path` (string, default `prompt`); `custom_context` (string).

### `system.version_snapshot`

Store a snapshot of the workflow state in agent memory.

Parameters: `snapshot_tag` (string, default `v1.0-checkpoint`); `auto_rollback_on_failure` (boolean, default `true`).

### `control.traffic_split`

Split traffic between variants, randomly or with sticky hashing.

Parameters: `experiment_name` (string, default `exp_v1`); `split_mode` (choice, default `sticky_hash`, one of `sticky_hash`, `random`); `weight_a` (number, default `50`); `weight_b` (number, default `50`); `enable_variant_c` (boolean, default `false`); `weight_c` (number, default `0`).

## Text and agents

### `ai.chat`

Single LLM call with a prompt.

Parameters: `model` (choice, required); `instructions` (string); `user_goal` (string, required); `temperature` (number, default `0.7`); `max_tokens` (number, default `2000`); `tool_strategy` (choice, default `none`, one of `none`); `max_steps` (number, default `1`).

### `ai.agent`

An LLM agent that can call tools (child nodes) to accomplish a goal.

Parameters: `model` (choice, required); `instructions` (string, required); `user_goal` (string, required); `knowledge_enabled` (boolean, default `false`); `max_steps` (number, default `15`); `max_depth` (number, default `3`); `temperature` (number, default `0.3`); `max_credits` (number); `tool_strategy` (choice, default `auto`, one of `auto`, `required`, `none`).

### `ai.extract`

Use an LLM to extract structured JSON matching a schema from free text.

Parameters: `model` (choice); `text` (string, required); `schema` (JSON, required).

### `ai.classify`

Classify input into one of N labels.

Parameters: `model` (choice); `input` (string, required); `labels` (JSON, default `["positive", "neutral", "negative"]`).

### `knowledge.retrieve`

Fetch the closest passages from the agent's knowledge base for a query.

Parameters: `query` (string, required); `k` (number); `threshold` (number); `source` (choice, default `workflow`, one of `all`, `workflow`, `global`).

### `analysis.evaluate`

Score a run or any text against your criteria (0-10 per criterion, weighted total).

Parameters: `criteria` (JSON, required); `model` (choice); `transcript_path` (string, default `$.output`); `transcript` (string).

### `analysis.extract_data`

Extract structured data from text according to a JSON schema or a field list.

Parameters: `text` (string, required); `schema` (JSON); `fields` (JSON); `model` (choice).

### `agent.call_subagent`

Run a sub-agent or nested workflow with parameter mapping.

Parameters: `workflow_id` (string, required); `input_data` (JSON); `wait_for_completion` (boolean, default `true`); `timeout_seconds` (number, default `300`).

### `agent.swarm_fanout`

Send a list of tasks to parallel agents and aggregate the results.

Parameters: `tasks_path` (string, default `$.items`); `subagent_workflow_id` (string, required); `concurrency` (number, default `5`); `aggregation` (choice, default `array`, one of `array`, `merge_dict`, `first_success`).

### `agent.critique_loop`

Generate, score against criteria and revise until a threshold is met.

Parameters: `task_prompt` (string, required); `evaluation_rubric` (string); `target_score` (number, default `8`); `max_refinement_steps` (number, default `3`); `evaluator_model` (choice, default `gpt-5.6-luna`, one of `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`, `gpt-5.4`, `gpt-5.4-mini`).

### `mcp.hub_call`

Call a tool on a server registered in your MCP hub.

Parameters: `server_id` (string, required); `tool_name` (string, required); `arguments` (JSON); `fail_silently` (boolean, default `false`).

### `memory.store`

Store a fact, rule or preference in the agent's long-term memory.

Parameters: `content` (string, required); `namespace` (string, default `default`); `collection_name` (string, default `default`); `tenant_id` (string); `category` (choice, default `brand_voice`, one of `brand_voice`, `user_preference`, `project_rule`, `fact`); `tags` (string); `metadata` (JSON); `ttl_seconds` (number, default `0`); `ttl_days` (number, default `0`); `embedding` (JSON).

### `memory.query`

Search long-term memory semantically.

Parameters: `query` (string, required); `namespace` (string, default `default`); `collection_name` (string, default `default`); `tenant_id` (string); `category_filter` (choice, default `all`, one of `all`, `brand_voice`, `user_preference`, `project_rule`, `fact`); `filter_metadata` (JSON); `min_score` (number, default `0.7`); `top_k` (number, default `3`); `query_vector` (JSON).

### `ai.vision_analyzer`

Analyse an image: aesthetic score, composition, colour palette, text and objects.

Parameters: `image_url` (string, required); `extract_color_palette` (boolean, default `true`); `score_aesthetic` (boolean, default `true`); `extract_ocr_text` (boolean, default `true`).

### `ai.code_sandbox_exec`

Run a data transformation or calculation script in an isolated environment.

Parameters: `language` (choice, default `python`, one of `python`, `javascript`); `code` (string); `timeout_ms` (number, default `3000`).

### `agent.consensus_aggregate`

Aggregate answers of several agents and pick a winner by vote or confidence.

Parameters: `aggregation_strategy` (choice, default `majority_vote`, one of `majority_vote`, `weighted_confidence`, `llm_jury_synthesis`, `unanimous_or_fallback`); `min_quorum` (number, default `2`); `fallback_strategy` (choice, default `highest_confidence`, one of `highest_confidence`, `first_valid`, `fail`); `confidence_field` (string, default `confidence`).

### `agent.self_healing`

Catch execution errors and adjust parameters or payload.

Parameters: `strategy` (choice, default `schema_and_params`, one of `schema_and_params`, `model_fallback`, `prompt_compression`); `max_repair_attempts` (number, default `3`); `auto_commit_patch` (boolean, default `true`).

## Images

### `fotohub.gallery.save`

Save a generated or transformed image to your FOTOhub photo gallery.

Parameters: `title` (string); `visibility` (choice, default `private`, one of `private`, `public`, `unlisted`); `image_url` (string).

### `fotohub.image.generate`

Create a new image from a text prompt, optionally guided by a reference photo, using a FOTOhub model.

Parameters: `model` (choice, required); `prompt` (string, required); `reference_image_url` (string); `aspect_ratio` (choice, default `1:1`, one of `1:1`, `16:9`, `9:16`, `4:3`, `3:4`, `3:2`, `2:3`, `21:9`); `count` (number, default `1`); `negative_prompt` (string); `seed` (number).

### `fotohub.image.upscale`

Increase image resolution 2x or 4x.

Parameters: `image_url` (string, required); `scale` (choice, default `2`, one of `2`, `4`).

### `fotohub.image.remove_bg`

Cut out the subject of an image.

Parameters: `image_url` (string, required); `model` (choice).

### `fotohub.image.colorize`

Add color to a black & white photo.

Parameters: `image_url` (string, required).

### `fotohub.image.style_transfer`

Apply an artistic style to a photo, using the photo as reference and your style description as the instruction.

Parameters: `image_url` (string, required); `style_prompt` (string, required).

### `fotohub.image.inpaint`

Fill a masked region by reconstructing it from its surroundings. Not text guided.

Parameters: `image_url` (string, required); `mask_url` (string, required); `model` (choice); `radius` (number, default `5`).

### `fotohub.image.outpaint`

Extend an image beyond its borders with structure-aware fill. Not text guided.

Parameters: `image_url` (string, required); `direction` (choice, default `all`, one of `left`, `right`, `up`, `down`, `all`); `pixels` (number, default `256`); `model` (choice); `radius` (number, default `5`).

### `fotohub.image.face_restore`

Clean up faces in old or low-resolution photos.

Parameters: `image_url` (string, required); `upscale` (choice, default `1`, one of `1`, `2`).

### `fotohub.image.denoise`

Remove grain and noise while keeping detail.

Parameters: `image_url` (string, required); `strength` (number, default `1`).

### `fotohub.image.auto_enhance`

One-click AI enhancement (exposure + sharpness + color).

Parameters: `image_url` (string, required).

### `fotohub.image.color_grade`

Apply a colour-grade preset (cinematic, teal & orange, noir, matte ...).

Parameters: `image_url` (string, required); `preset` (choice, default `cinematic`, one of `cinematic`, `warm`, `cool`, `vintage`, `noir`, `sepia`, `teal_orange`, `bleach_bypass`, `cross_process`, `hdr`, `matte`, `faded`, `dramatic`, `pastel`).

### `fotohub.image.filter`

Apply a classic filter: sharpen, blur, edge detect, emboss, grain, unsharp mask.

Parameters: `image_url` (string, required); `filter` (choice, default `sharpen`, one of `sharpen`, `unsharp_mask`, `blur`, `edge`, `emboss`, `grain`); `amount` (number, default `1`).

### `fotohub.image.resize`

Change an image's dimensions (with optional aspect lock).

Parameters: `image_url` (string, required); `width` (number, required); `height` (number); `mode` (choice, default `fit`, one of `fit`, `stretch`).

### `fotohub.image.smart_crop`

Crop to exact target pixel dimensions using saliency detection to keep the important content.

Parameters: `image_url` (string, required); `target_width` (number, required); `target_height` (number, required).

### `fotohub.image.watermark`

Add text or image watermark.

Parameters: `image_url` (string, required); `text` (string, default `© FOTOhub`); `position` (choice, default `bottom-right`, one of `top-left`, `top-right`, `bottom-left`, `bottom-right`, `center`); `opacity` (number, default `0.7`).

### `fotohub.image.generate_bg`

Composite a subject onto a freshly generated AI background.

Parameters: `image_url` (string, required); `bg_prompt` (string, required).

## Video

### `fotohub.video.generate`

Create a video from a prompt or an image.

Parameters: `model` (choice, required); `prompt` (string, required); `first_frame_url` (string); `last_frame_url` (string); `duration_s` (number, default `5`); `aspect_ratio` (choice, default `16:9`, one of `16:9`, `9:16`, `1:1`); `resolution` (choice, default `720p`, one of `720p`, `1080p`, `4k`); `generate_audio` (choice, default `true`, one of `true`, `false`).

### `fotohub.video.animate_image`

Turn a still image into a short animated clip.

Parameters: `image_url` (string, required); `motion_prompt` (string, default `subtle natural motion`); `duration_s` (number, default `4`).

### `fotohub.video.transcribe`

Speech-to-text for a video.

Parameters: `video_url` (string, required); `language` (choice, default `auto`, one of `auto`, `en`, `pl`, `de`, `es`, `fr`, `it`, `pt`).

### `fotohub.video.render_timeline`

Render a saved timeline project to a video file; billed to your wallet.

Parameters: `project_id` (string, required); `ops` (JSON); `format` (choice, default `mp4`, one of `mp4`, `webm`, `mov`); `quality` (choice, default `1080p`, one of `720p`, `1080p`, `4k`); `wait` (boolean, default `true`).

### `fotohub.video.timeline_edit`

Apply up to 40 timeline operations to a project.

Parameters: `project_id` (string, required); `ops` (JSON, required); `dry_run` (boolean, default `false`).

### `fotohub.video.render_project`

Render a multi-track video project from an inline timeline JSON.

Parameters: `project_json` (JSON, required); `format` (choice, default `project`, one of `project`, `mp4`, `webm`, `mov`, `gif`, `mp3`, `wav`); `resolution` (choice, default `project`, one of `project`, `480p`, `720p`, `1080p`, `4k`); `quality` (choice, default `project`, one of `project`, `draft`, `standard`, `high`, `ultra`); `timeout_s` (number, default `480`).

### `fotohub.video.transcode`

Convert a video to another format/codec/resolution.

Parameters: `input_url` (string, required); `output_format` (choice, default `mp4`, one of `mp4`, `mov`, `gif`); `quality` (choice, default `720p`, one of `1080p`, `720p`, `480p`).

### `fotohub.video.trim`

Cut a video to [start, end] seconds.

Parameters: `video_url` (string, required); `start_s` (number, default `0`); `end_s` (number, required); `output_format` (choice, default `mp4`, one of `mp4`, `mov`).

### `fotohub.video.merge`

Concatenate multiple clips into one.

Parameters: `clips` (JSON, required); `transition` (choice, default `none`, one of `none`, `fade`, `dissolve`).

### `fotohub.video.extract_audio`

Pull the audio track out of a video (MP3 by default).

Parameters: `video_url` (string, required); `format` (choice, default `mp3`, one of `mp3`, `wav`, `aac`, `flac`).

### `fotohub.video.extract_frames`

Grab N still frames from a video at even intervals.

Parameters: `video_url` (string, required); `count` (number, default `10`); `output_format` (choice, default `jpg`, one of `jpg`, `png`).

### `fotohub.video.stabilize`

Remove camera shake.

Parameters: `video_url` (string, required); `preset` (choice, default `smooth`, one of `smooth`, `very_smooth`, `cinematic`, `action`).

### `fotohub.video.compress`

Reduce file size while preserving quality.

Parameters: `video_url` (string, required); `target_size_mb` (number, default `25`); `quality` (choice, one of ``, `draft`, `standard`, `high`).

### `fotohub.video.summarize`

Summarise what is said in a video: transcript, key points and topics.

Parameters: `video_url` (string); `transcript` (string); `max_words` (number, default `120`); `language` (string, default `auto`).

### `fotohub.shorts.clip_auto`

Find the best moments of a video and reframe them to 9:16.

Parameters: `video_url` (string, required); `max_clips` (number, default `3`); `aspect_ratio` (choice, default `9:16`, one of `9:16`, `1:1`, `4:5`, `16:9`); `caption_style` (choice, default `hormozi`, one of `hormozi`, `beasty`, `karaoke`, `neon`, `clean`, `typewriter`); `min_duration_s` (number, default `15`); `max_duration_s` (number, default `60`).

### `fotohub.shorts.subtitles_karaoke`

Transcribe the whole video and burn in subtitles.

Parameters: `video_url` (string, required); `style` (choice, default `hormozi`, one of `hormozi`, `beasty`, `karaoke`, `neon`, `clean`, `typewriter`); `words_per_line` (number, default `3`); `language` (choice, default `auto`, one of `auto`, `pl`, `en`, `de`, `es`, `fr`, `it`, `pt`).

### `fotohub.shorts.add_bumper`

Add your brand clip before or after a video.

Parameters: `video_url` (string, required); `bumper_url` (string); `bumper_type` (choice, default `outro`, one of `intro`, `outro`, `both`).

### `fotohub.ugc.script_generator`

Write a Hook-Problem-Agitate-Solution-CTA script for a product.

Parameters: `product_name` (string, required); `product_url` (string); `hook_style` (choice, default `curiosity`, one of `curiosity`, `shock`, `question`, `before_after`); `target_audience` (string); `duration_target_s` (number, default `30`); `language` (string, default `pl`); `model` (choice).

### `fotohub.ugc.actor_render`

Render a creator-style presenter with lip sync.

Parameters: `actor_id` (string, required); `script_text` (string, required); `product_image_url` (string); `camera_angle` (choice, default `selfie`, one of `selfie`, `close_up`, `medium`); `language` (choice, default `en`, one of `en`, `pl`, `de`, `es`, `fr`, `it`, `pt`).

### `fotohub.ugc.product_tryon`

Put a garment or product from a photo on a person.

Parameters: `person_image_url` (string, required); `clothing_image_url` (string, required); `category` (choice, default `tops`, one of `tops`, `bottoms`, `one_piece`).

## Audio

### `fotohub.audio.generate_voice`

Text to speech through the FOTOhub speech API, billed to your wallet per 1000 characters, at least 1000 per request.

Parameters: `model` (choice, required); `text` (string, required); `voice_id` (string); `language` (choice, default `pl`, one of `pl`, `en`, `de`, `es`, `fr`, `it`); `speed` (number, default `1.0`).

### `fotohub.audio.generate_music`

Create an original music track through the FOTOhub music API, billed to your wallet.

Parameters: `model` (choice, required); `prompt` (string, required); `genre` (choice, default `electronic`, one of `electronic`, `hip-hop`, `pop`, `rock`, `classical`, `jazz`, `ambient`, `lo-fi`, `cinematic`, `synthwave`, `acoustic`); `mood` (choice, default `energetic`, one of `energetic`, `calm`, `epic`, `happy`, `dark`, `melancholic`, `inspirational`, `dramatic`, `chill`); `duration_s` (number, default `30`); `instrumental` (choice, default `true`, one of `true`, `false`).

### `fotohub.audio.generate_sfx`

Create a sound effect from a prompt (up to 15 seconds), billed to your wallet.

Parameters: `prompt` (string, required); `duration_s` (number, default `3`).

### `fotohub.audio.mastering`

Professional AI audio mastering with EQ, compression and limiter presets.

Parameters: `audio_url` (string, required); `preset` (choice, default `balanced`, one of `balanced`, `loud`, `dynamic`, `warm`, `bright`, `podcast`, `streaming`); `target_lufs` (number, default `-14`); `output_format` (choice, default `wav`, one of `wav`, `mp3`, `flac`).

### `fotohub.audio.dubbing`

Translate and re-voice speech on the original timeline.

Parameters: `audio_url` (string, required); `target_language` (choice, default `en`); `source_language` (choice, default `auto`); `builtin_voice` (string); `max_stretch` (number, default `1.35`).

### `fotohub.audio.transcribe`

Speech-to-text for an audio or video file.

Parameters: `audio_url` (string, required); `language` (choice, default `auto`, one of `auto`, `en`, `pl`, `de`, `es`, `fr`, `it`, `pt`).

### `fotohub.audio.speech_to_speech`

Re-voice a recording with a built-in IDA Voice voice.

Parameters: `audio_url` (string, required); `builtin_voice` (string, required); `start_seconds` (number, default `0`); `duration_seconds` (number, required, default `30`).

### `fotohub.audio.mix`

Mix up to 16 audio or video files into one track with per-track volume and pan.

Parameters: `tracks` (JSON, required); `output_format` (choice, default `mp3`, one of `mp3`, `wav`, `aac`, `flac`); `normalize` (boolean, default `true`).

### `fotohub.audio.apply_effect`

Apply EQ / reverb / compression / echo to a track.

Parameters: `audio_url` (string, required); `effect` (choice, default `reverb`, one of `reverb`, `delay`, `chorus`, `compressor`, `limiter`, `noise_gate`, `distortion`, `phaser`, `flanger`, `pitch_shift`, `time_stretch`, `eq`).

### `fotohub.audio.normalize`

2-pass EBU R128 loudness normalization.

Parameters: `audio_url` (string, required); `target_lufs` (number, default `-16`).

### `fotohub.audio.separate_stems`

Split a mix into vocals, drums, bass and other.

Parameters: `audio_url` (string, required); `model` (choice).

### `fotohub.audio.trim`

Cut audio to [start, end] seconds.

Parameters: `audio_url` (string, required); `start_time` (number, default `0`); `end_time` (number, required).

### `fotohub.audio.merge`

Join multiple clips end-to-end.

Parameters: `audio_urls` (JSON, required); `crossfade_ms` (number, default `0`).

## Brand assets

### `fotohub.brand.get_face`

Fetch a brand face/character by ID.

Parameters: `brand_id` (string, required); `face_id` (string, required).

### `fotohub.brand.generate_face`

Generate a new brand face.

Parameters: `brand_id` (string, required); `prompt` (string, required); `ai_model` (choice); `generation_config` (JSON).

### `fotohub.brand.get_logo`

Fetch a logo asset by ID.

Parameters: `brand_id` (string, required); `logo_id` (string, required).

### `fotohub.brand.get_product_shot`

Fetch a stored product photo by ID.

Parameters: `brand_id` (string, required); `product_id` (string, required).

### `fotohub.brand.extract_palette`

Extract dominant + complementary colors from an image.

Parameters: `brand_id` (string, required); `image_url` (string, required); `num_colors` (number, default `6`).

### `fotohub.brand.apply_to_image`

Composite the brand's logo onto an image.

Parameters: `image_url` (string, required); `brand_id` (string, required); `logo_id` (string); `position` (choice, default `bottom-right`, one of `center`, `top-left`, `top-right`, `bottom-left`, `bottom-right`, `tile`); `opacity` (number, default `0.6`); `scale` (number, default `0.18`); `margin` (number, default `24`).

## Social publishing

### `social.publish_instagram_post`

Publish a post to Instagram.

Parameters: `account_id` (string, required); `caption` (string, required); `media_url` (string, required); `hashtags` (string).

### `social.publish_instagram_reel`

Publish a reel to Instagram.

Parameters: `account_id` (string, required); `caption` (string, required); `media_url` (string, required); `hashtags` (string).

### `social.publish_instagram_story`

Publish a story to Instagram.

Parameters: `account_id` (string, required); `caption` (string); `media_url` (string, required); `hashtags` (string).

### `social.publish_facebook_post`

Publish a post to Facebook.

Parameters: `account_id` (string, required); `caption` (string, required); `media_url` (string); `hashtags` (string); `link_url` (string).

### `social.publish_linkedin_post`

Publish a post to LinkedIn.

Parameters: `account_id` (string, required); `caption` (string, required); `media_url` (string); `hashtags` (string).

### `social.publish_twitter_post`

Publish a post to X (Twitter).

Parameters: `account_id` (string, required); `caption` (string, required); `media_url` (string); `hashtags` (string); `post_type` (choice, default `post`, one of `post`, `thread`); `poll_options` (string); `poll_duration_hours` (number, default `24`).

### `social.publish_tiktok_video`

Publish a video to TikTok.

Parameters: `account_id` (string, required); `caption` (string); `media_url` (string, required); `hashtags` (string); `privacy` (choice, default `SELF_ONLY`, one of `SELF_ONLY`, `PUBLIC_TO_EVERYONE`, `MUTUAL_FOLLOW_FRIENDS`, `FOLLOWER_OF_CREATOR`).

### `social.schedule_post`

Queue a post for future publication.

Parameters: `account_id` (string, required); `caption` (string, required); `media_url` (string); `scheduled_at` (string, required); `hashtags` (string).

### `social.list_accounts`

List your connected social accounts; use the returned id as account_id.

Parameters: `platform` (choice, one of ``, `facebook`, `instagram`, `linkedin`, `twitter`, `tiktok`).

### `social.generate_caption`

Generate a caption plus hashtags for a topic, tuned to a platform and a tone.

Parameters: `topic` (string, required); `platform` (choice, default `instagram`, one of `facebook`, `instagram`, `linkedin`, `twitter`, `tiktok`); `tone` (choice, default `casual`, one of `casual`, `professional`, `funny`, `inspiring`); `hashtag_count` (number, default `10`); `language` (string); `model` (choice).

### `social.generate_hashtags`

Produce N hashtags for a topic.

Parameters: `topic` (string, required); `count` (number, default `10`); `platform` (string); `language` (string); `model` (choice).

### `social.listen_mentions`

Ensure a listening keyword exists and fetch its detected mentions.

Parameters: `keyword` (string, required); `platforms` (choice, one of `facebook`, `instagram`, `linkedin`, `twitter`, `tiktok`); `max_results` (number, default `25`).

### `fotohub.social.cross_publish`

Publish one video to several platforms.

Parameters: `video_url` (string, required); `title` (string, required); `description` (string); `platforms` (choice, default `all`, one of `all`, `tiktok`, `instagram`, `facebook`); `schedule_time` (string).

## Apps and marketplaces

### `mcp.call_tool`

Call a tool on a connected MCP server.

Parameters: `server_name` (string, required); `tool_name` (string, required); `arguments` (JSON).

### `slack.send_message`

Post a message to a channel or DM. Connection: `slack`.

Parameters: `channel` (string, required); `text` (string, required); `blocks` (JSON).

### `slack.upload_file`

Share a file to a Slack channel. Connection: `slack`.

Parameters: `channel` (string, required); `file_url` (string, required); `title` (string).

### `gmail.send`

Send an email via the connected Gmail account. Connection: `google`.

Parameters: `to` (string, required); `cc` (string); `subject` (string, required); `body` (string, required); `body_type` (choice, default `text`, one of `text`, `html`).

### `gmail.list`

Query messages using Gmail search syntax. Connection: `google`.

Parameters: `query` (string, default `is:unread`); `max_results` (number, default `20`); `page_token` (string).

### `calendar.create_event`

Create a Google Calendar event. Connection: `google`.

Parameters: `calendar_id` (string, default `primary`); `title` (string, required); `description` (string); `start` (string, required); `end` (string, required); `attendees` (string); `time_zone` (string).

### `drive.upload`

Upload a file to Google Drive. Connection: `google`.

Parameters: `file_url` (string, required); `folder_id` (string); `filename` (string).

### `sheets.append_row`

Append a row to a Google Sheet. Connection: `google`.

Parameters: `spreadsheet_id` (string, required); `sheet_name` (string, default `Sheet1`); `values` (JSON, required).

### `sheets.read_range`

Read a range of cells from a Google Sheet. Connection: `google`.

Parameters: `spreadsheet_id` (string, required); `range` (string, required).

### `notion.create_page`

Create a page in a Notion database. Connection: `notion`.

Parameters: `database_id` (string, required); `properties` (JSON, required); `content_md` (string).

### `notion.query_db`

Fetch pages from a Notion database with filters. Connection: `notion`.

Parameters: `database_id` (string, required); `filter` (JSON); `page_size` (number, default `25`); `start_cursor` (string).

### `airtable.create_record`

Create one record in an Airtable base/table. Connection: `airtable`.

Parameters: `base_id` (string, required); `table` (string, required); `fields` (JSON, required); `typecast` (boolean, default `false`).

### `airtable.list_records`

Fetch records from a table (with optional filterByFormula). Connection: `airtable`.

Parameters: `base_id` (string, required); `table` (string, required); `filter_by_formula` (string); `max_records` (number, default `50`); `offset` (string).

### `discord.send_message`

Post to a Discord channel via webhook or bot token. Connection: `discord`.

Parameters: `channel_id` (string); `content` (string, required); `embeds` (JSON).

### `telegram.send_message`

Send a message via Telegram Bot API. Connection: `telegram`.

Parameters: `chat_id` (string, required); `text` (string, required); `parse_mode` (choice, default `none`, one of `none`, `Markdown`, `HTML`).

### `twilio.send_sms`

Send an SMS via Twilio. Connection: `twilio`.

Parameters: `to` (string, required); `body` (string, required).

### `shopify.create_product`

Add a new product to the Shopify store. Connection: `shopify`.

Parameters: `title` (string, required); `description` (string); `price` (number, required); `images` (JSON); `variants` (JSON).

### `shopify.update_product`

Update product fields. Connection: `shopify`.

Parameters: `product_id` (string, required); `fields` (JSON, required).

### `shopify.list_products`

Paginate products in the Shopify store. Connection: `shopify`.

Parameters: `limit` (number, default `50`); `status` (string); `page_info` (string).

### `shopify.update_inventory`

Adjust stock level for a variant. Connection: `shopify`.

Parameters: `inventory_item_id` (string, required); `location_id` (string, required); `available` (number, required).

### `shopify.list_orders`

Fetch recent orders, optionally filtered. Connection: `shopify`.

Parameters: `status` (choice, default `any`, one of `any`, `open`, `closed`, `cancelled`); `financial_status` (choice, default `any`, one of `any`, `paid`, `pending`, `refunded`, `partially_refunded`); `limit` (number, default `50`); `since_id` (string); `page_info` (string).

### `shopify.fulfill_order`

Mark an order as fulfilled with tracking info. Connection: `shopify`.

Parameters: `order_id` (string, required); `tracking_number` (string); `tracking_company` (string); `notify_customer` (boolean, default `true`).

### `woocommerce.create_product`

Create a product in WooCommerce via REST API. Connection: `woocommerce`.

Parameters: `name` (string, required); `sku` (string); `regular_price` (number, required); `description` (string); `categories` (JSON); `images` (JSON); `status` (choice, default `publish`, one of `publish`, `draft`, `private`).

### `woocommerce.update_product`

Update WooCommerce product fields. Connection: `woocommerce`.

Parameters: `product_id` (string, required); `fields` (JSON, required).

### `woocommerce.list_orders`

Paginate recent WooCommerce orders. Connection: `woocommerce`.

Parameters: `status` (choice, default `any`, one of `any`, `pending`, `processing`, `completed`, `refunded`); `per_page` (number, default `20`).

### `allegro.create_listing`

Create a new Allegro offer. Connection: `allegro`.

Parameters: `name` (string, required); `category_id` (string, required); `price` (number, required); `quantity` (number, required, default `1`); `description_html` (string, required); `images` (JSON, required); `parameters` (JSON); `condition` (choice, default `NEW`, one of `NEW`, `USED`); `delivery_shipping_rates_id` (string); `publication_status` (choice, default `ACTIVE`, one of `ACTIVE`, `INACTIVE`); `product_parameters` (JSON); `product_set_extra` (JSON); `handling_time` (string).

### `allegro.update_listing`

Change price, stock or parameters of an offer. Connection: `allegro`.

Parameters: `offer_id` (string, required); `fields` (JSON, required).

### `allegro.end_listing`

End an active Allegro offer. Connection: `allegro`.

Parameters: `offer_id` (string, required).

### `allegro.list_orders`

List orders from the last N days. Connection: `allegro`.

Parameters: `days` (number, default `7`); `status` (choice, default `READY_FOR_PROCESSING`, one of `BOUGHT`, `READY_FOR_PROCESSING`, `PROCESSING`, `READY_FOR_SHIPMENT`, `SENT`, `PICKED_UP`, `CANCELLED`).

### `etsy.create_listing`

Create an Etsy draft listing, optionally publishing it. Connection: `etsy`.

Parameters: `title` (string, required); `description` (string, required); `price` (number, required); `quantity` (number, required, default `1`); `taxonomy_id` (string, required); `type` (choice, default `physical`, one of `physical`, `download`, `both`); `shipping_profile_id` (string); `readiness_state_id` (string); `who_made` (choice, default `i_did`, one of `i_did`, `someone_else`, `collective`); `when_made` (choice, default `made_to_order`); `tags` (JSON); `materials` (JSON); `image_ids` (JSON); `publish` (boolean, default `false`); `shop_id` (string).

### `etsy.update_listing`

Change fields of an Etsy listing. Connection: `etsy`.

Parameters: `listing_id` (string, required); `fields` (JSON, required); `shop_id` (string).

### `etsy.list_orders`

Fetch orders (receipts) from an Etsy shop. Connection: `etsy`.

Parameters: `was_paid` (choice, default `true`, one of `any`, `true`, `false`); `was_shipped` (choice, default `false`, one of `any`, `true`, `false`); `limit` (number, default `25`); `days` (number); `shop_id` (string).

### `baselinker.add_product`

Add a product to the BaseLinker catalogue. Connection: `baselinker`.

Parameters: `inventory_id` (string, required); `sku` (string, required); `name` (string, required); `price_brutto` (number, required); `quantity` (number, required, default `0`); `description_html` (string); `images` (JSON); `features` (JSON); `warehouse_id` (string).

### `baselinker.update_stock`

Update SKU stock in a BaseLinker warehouse. Connection: `baselinker`.

Parameters: `inventory_id` (string, required); `sku` (string, required); `quantity` (number, required); `warehouse_id` (string).

### `baselinker.list_orders`

Fetch BaseLinker orders. Connection: `baselinker`.

Parameters: `days` (number, default `7`); `status_id` (string).

### `ebay.create_listing`

Create and publish a fixed-price eBay offer. Connection: `ebay`.

Parameters: `marketplace_id` (string, required); `sku` (string, required); `title` (string, required); `description_html` (string, required); `price` (number, required); `currency` (string); `quantity` (number, required, default `1`); `category_id` (string, required); `condition` (choice, default `NEW`, one of `NEW`, `LIKE_NEW`, `NEW_OTHER`, `NEW_WITH_DEFECTS`, `USED_EXCELLENT`, `USED_VERY_GOOD`, `USED_GOOD`, `USED_ACCEPTABLE`, `FOR_PARTS_OR_NOT_WORKING`); `images` (JSON, required); `aspects` (JSON, required); `merchant_location_key` (string, required); `fulfillment_policy_id` (string, required); `payment_policy_id` (string, required); `return_policy_id` (string, required); `content_language` (string).

### `ebay.update_listing`

Change price, quantity or other offer fields. Connection: `ebay`.

Parameters: `offer_id` (string, required); `fields` (JSON, required); `content_language` (string).

### `ebay.list_orders`

Fetch eBay orders. Connection: `ebay`.

Parameters: `days` (number, default `7`); `order_status` (choice, default `NOT_STARTED_OR_IN_PROGRESS`, one of `NOT_STARTED_OR_IN_PROGRESS`, `FULFILLED_OR_IN_PROGRESS`, `ANY`).

### `ebay.ship_order`

Create a shipment with a tracking number. Connection: `ebay`.

Parameters: `order_id` (string, required); `tracking_number` (string, required); `carrier` (string, required); `line_items` (JSON).

### `empik.create_offer`

Submit an offer for an existing product on Empik Marketplace. Connection: `empik`.

Parameters: `shop_sku` (string, required); `product_id` (string, required); `product_id_type` (choice, default `EAN`, one of `EAN`, `SKU`, `ISBN`, `UPC`, `ASIN`, `GTIN`, `MPN`); `price` (number, required); `quantity` (number, required, default `1`); `state_code` (string, required); `leadtime_to_ship` (number); `description` (string); `shop_id` (string).

### `empik.list_orders`

Fetch Empik Marketplace orders. Connection: `empik`.

Parameters: `days` (number, default `7`); `status` (choice, default `WAITING_ACCEPTANCE`, one of `ANY`, `STAGING`, `WAITING_ACCEPTANCE`, `WAITING_DEBIT`, `WAITING_DEBIT_PAYMENT`, `SHIPPING`, `SHIPPED`, `TO_COLLECT`, `RECEIVED`, `CLOSED`, `REFUSED`, `CANCELED`); `shop_id` (string).

### `olx.create_ad`

Create an OLX.pl ad (subject to moderation). Connection: `olx`.

Parameters: `title` (string, required); `description` (string, required); `price` (number, required); `category_id` (string, required); `city_id` (number, required); `district_id` (number); `latitude` (number); `longitude` (number); `contact_name` (string, required); `contact_phone` (string, required); `attributes` (JSON, required); `images` (JSON); `advertiser_type` (choice, default `business`, one of `private`, `business`); `negotiable` (boolean, default `false`); `external_id` (string).

### `olx.list_messages`

Fetch buyer messages. Connection: `olx`.

Parameters: `unread_only` (boolean, default `true`); `limit` (number, default `50`).

### `erli.create_listing`

List a product on Erli (accepted asynchronously). Connection: `erli`.

Parameters: `external_id` (string, required); `title` (string, required); `category_id` (string, required); `price` (number, required); `quantity` (number, required, default `1`); `description_html` (string, required); `images` (JSON, required); `dispatch_days` (number, default `1`); `ean` (string); `sku` (string); `tax_rate` (choice, one of `TAX_23`, `TAX_8`, `TAX_5`, `TAX_0`, `TAX_7`, `TAX_19`, `TAX_NP`, `TAX_ZW`).

### `erli.list_orders`

Fetch Erli orders. Connection: `erli`.

Parameters: `days` (number, default `7`); `status` (choice, default `created`, one of `any`, `created`, `readyToProcess`, `inProgress`, `sent`, `readyToPickup`, `received`, `canceled`, `returned`, `returningToSender`); `only_purchased` (boolean, default `true`).

### `kaufland.create_offer`

Create a unit offer on Kaufland Global Marketplace. Connection: `kaufland`.

Parameters: `storefront` (choice, required, default `de`, one of `de`, `cz`, `sk`, `pl`, `at`, `fr`, `it`, `es`, `nl`); `offer_id` (string, required); `ean` (string, required); `price` (number, required); `quantity` (number, required, default `1`); `handling_time` (number, required, default `2`); `condition` (choice, default `NEW`, one of `NEW`, `USED___AS_NEW`, `USED___VERY_GOOD`, `USED___GOOD`, `USED___ACCEPTABLE`, `REFURBISHED___AS_NEW`, `REFURBISHED___VERY_GOOD`, `REFURBISHED___GOOD`, `REFURBISHED___ACCEPTABLE`); `id_shipping_group` (number); `id_warehouse` (number); `vat_indicator` (choice, one of `standard_rate`, `reduced_rate_1`, `reduced_rate_2`, `super_reduced_rate`, `zero_rate`); `note` (string).

### `kaufland.list_orders`

Fetch Kaufland order units. Connection: `kaufland`.

Parameters: `storefront` (choice, required, default `de`, one of `de`, `cz`, `sk`, `pl`, `at`, `fr`, `it`, `es`, `nl`); `days` (number, default `7`); `status` (choice, default `open`, one of `any`, `open`, `need_to_be_sent`, `sent`, `sent_and_autopaid`, `received`, `returned`, `returned_paid`, `cancelled`).

### `stripe.create_checkout`

Create a Checkout Session and return the URL. Connection: `stripe`.

Parameters: `line_items` (JSON, required); `success_url` (string, required); `cancel_url` (string, required); `mode` (choice, default `payment`, one of `payment`, `subscription`); `idempotency_key` (string).

### `stripe.list_customers`

Paginate through Stripe customers. Connection: `stripe`.

Parameters: `email` (string); `limit` (number, default `20`).

### `mailchimp.add_subscriber`

Add or update a subscriber in a list. Connection: `mailchimp`.

Parameters: `list_id` (string, required); `email` (string, required); `merge_fields` (JSON); `double_optin` (boolean, default `true`).

## Storage

### `storage.dropbox_upload`

Upload a file from a URL to your Dropbox (up to 100 MB). Connection: `dropbox`.

Parameters: `file_url` (string); `target_path` (string, required); `on_conflict` (choice, default `rename`, one of `rename`, `overwrite`, `fail`).

### `storage.dropbox_list`

List files and folders in a Dropbox folder. Connection: `dropbox`.

Parameters: `folder_path` (string, default `/`); `recursive` (boolean, default `false`); `max_results` (number, default `500`).

### `storage.onedrive_upload`

Upload a file from a URL to your OneDrive (up to 100 MB). Connection: `microsoft`.

Parameters: `file_url` (string); `target_path` (string, required); `on_conflict` (choice, default `rename`, one of `rename`, `overwrite`, `fail`).

### `storage.s3_put`

Upload a file from a URL to your S3 bucket. Connection: `aws_s3`.

Parameters: `bucket` (string, required); `key` (string, required); `file_url` (string); `content_type` (string); `region` (string); `endpoint` (string).

### `storage.s3_get_url`

Create a presigned GET link to an object in your bucket. Connection: `aws_s3`.

Parameters: `bucket` (string, required); `key` (string, required); `expires_in` (number, default `3600`); `region` (string); `endpoint` (string).

### `storage.r2_put`

Upload a file from a URL to your Cloudflare R2 bucket. Connection: `cloudflare_r2`.

Parameters: `bucket` (string, required); `key` (string, required); `file_url` (string); `content_type` (string); `account_id` (string); `public_base_url` (string).

### `fotohub.files.save`

Save a file to your FOTOhub File Manager.

Parameters: `file_url` (string); `name` (string, default `plik-agenta.png`); `folder_id` (string).

### `fotohub.bucket.upload`

Store an object in your FOTOhub storage bucket.

Parameters: `bucket_name` (string, required); `key` (string, required); `file_url` (string).

### `fotohub.files.get`

Get metadata and the URL of a File Manager file.

Parameters: `file_id` (string); `file_path` (string).

### `fotohub.bucket.download`

Create a time-limited download URL for an object in your bucket.

Parameters: `bucket_name` (string, required); `key` (string, required).

## Local tools

### `local.ai.summarize`

Summarise text with FOTOhub AI.

Parameters: `text` (string, required); `model` (choice); `max_words` (number, default `120`); `style` (choice, default `neutral`, one of `neutral`, `bullet_points`, `executive`).

### `local.ai.extract_json`

Extract JSON matching a schema from text.

Parameters: `text` (string, required); `schema` (JSON, required); `model` (choice).

### `local.ai.classify`

Assign text to one of the given labels.

Parameters: `input` (string, required); `labels` (JSON, default `["positive", "neutral", "negative"]`); `model` (choice).

### `local.ai.rewrite`

Rewrite text as instructed.

Parameters: `text` (string, required); `instruction` (string, required); `model` (choice).

### `local.ai.translate`

Translate text to a given language.

Parameters: `text` (string, required); `target_language` (string, required); `source_language` (string, default `auto`); `model` (choice).

### `local.ai.evaluate`

Judge text against a criterion (score or pass/fail).

Parameters: `text` (string, required); `criterion` (string, required); `scale` (choice, default `1-5`, one of `1-5`, `1-10`, `pass_fail`); `model` (choice).

### `local.regex.extract`

Return all regular expression matches.

Parameters: `text` (string, required); `pattern` (string, required); `flags` (string).

### `local.regex.replace`

Replace regular expression matches.

Parameters: `text` (string, required); `pattern` (string, required); `replacement` (string); `flags` (string); `count` (number, default `0`).

### `local.csv.parse`

Parse CSV text into objects or rows.

Parameters: `text` (string, required); `delimiter` (string, default `,`); `has_header` (boolean, default `true`).

### `local.csv.aggregate`

Sum, average, count, min or max rows, optionally grouped.

Parameters: `rows` (JSON); `field` (string); `op` (choice, default `sum`, one of `sum`, `avg`, `count`, `min`, `max`); `group_by` (string).

### `local.csv.stringify`

Turn an array of objects into CSV text.

Parameters: `rows` (JSON, required); `delimiter` (string, default `,`); `columns` (JSON).

### `local.math.eval`

Evaluate an arithmetic expression safely.

Parameters: `expression` (string, required); `variables` (JSON).

### `local.stats.summary`

Count, sum, mean, median, min, max and standard deviation.

Parameters: `values` (JSON, required).

### `local.date.format`

Parse an ISO 8601 date, convert time zone and format it.

Parameters: `value` (string, required); `input_timezone` (string, default `UTC`); `output_timezone` (string, default `UTC`); `output_format` (string).

### `local.date.math`

Add or subtract intervals, or diff two dates.

Parameters: `value` (string, required); `operation` (choice, default `add`, one of `add`, `subtract`, `diff`); `amount` (number); `unit` (choice, default `days`, one of `seconds`, `minutes`, `hours`, `days`, `weeks`); `other_value` (string).

### `local.template.render`

Render a multi-line text template from the context.

Parameters: `template` (string, required); `context` (JSON); `missing` (choice, default `empty`, one of `empty`, `keep`, `error`).

### `local.file.write`

Write text or JSON to the run workspace.

Parameters: `path` (string, required); `content` (JSON); `append` (boolean, default `false`).

### `local.file.read`

Read a file from the run workspace.

Parameters: `path` (string, required); `as` (choice, default `text`, one of `text`, `json`).

### `local.file.list`

List files in the run workspace.

Parameters: `glob_pattern` (string, default `**/*`).

### `local.file.merge`

Merge workspace files into one.

Parameters: `paths` (JSON, required); `output_path` (string, required); `separator` (string, default `
`).
