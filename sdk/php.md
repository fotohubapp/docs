# PHP

There is no FOTOhub PHP package: nothing to install from Packagist. The API is plain HTTPS and
JSON, so PHP's cURL extension is enough. The examples need PHP 8.1 or newer.

```bash
export FOTOHUB_API_KEY="fh_live_your_api_key"
```

## A small helper

Save as `fotohub.php`.

```php
<?php

final class FotoHubException extends RuntimeException
{
    public function __construct(
        public readonly int $status,
        public readonly mixed $detail,
        public readonly ?int $retryAfter = null,
    ) {
        parent::__construct("FOTOhub API error $status: " . json_encode($detail), $status);
    }
}

function fotohub(string $method, string $path, ?array $body = null, array $extraHeaders = []): array
{
    $headers = array_merge(['Authorization: Bearer ' . getenv('FOTOHUB_API_KEY')], $extraHeaders);
    $retryAfter = null;

    $ch = curl_init('https://apis.fotohub.app' . $path);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 300,
        CURLOPT_HEADERFUNCTION => function ($ch, string $line) use (&$retryAfter): int {
            if (stripos($line, 'retry-after:') === 0) {
                $retryAfter = (int) trim(substr($line, 12));
            }
            return strlen($line);
        },
    ]);
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body, JSON_THROW_ON_ERROR));
    }
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);

    $raw = curl_exec($ch);
    if ($raw === false) {
        throw new RuntimeException('Request failed: ' . curl_error($ch));
    }
    $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);

    $data = json_decode($raw, true);
    if ($status >= 400) {
        throw new FotoHubException($status, $data['detail'] ?? $data['error'] ?? $raw, $retryAfter);
    }
    return $data ?? [];
}
```

## Generate an image

```php
<?php
require 'fotohub.php';

$out = fotohub('POST', '/v1/ai/generate/image', [
    'model' => 'seedream-5-0-260128',
    'prompt' => 'A ceramic mug on a wooden table, soft morning light',
], ['X-Idempotency-Key: ' . bin2hex(random_bytes(16))]);

$image = $out['images'][0];
echo (is_string($image) ? $image : $image['url']), PHP_EOL;
echo 'Cost: $', $out['cost_usd'], PHP_EOL;
```

Some image models answer `202` with a `job_id` and `poll_url` instead; poll that URL as for video.
See [Image Generation](/api/image-generation).

## Chat

```php
<?php
require 'fotohub.php';

$out = fotohub('POST', '/v1/ai/chat/completions', [
    'model' => 'gpt-5.6-terra',
    'messages' => [['role' => 'user', 'content' => 'Write a two-line product description for a mug.']],
]);

echo $out['choices'][0]['message']['content'], PHP_EOL;
```

## Video: submit and poll

```php
<?php
require 'fotohub.php';

$job = fotohub('POST', '/v1/ai/generate/video', [
    'model' => 'seedance-2-0-mini',
    'prompt' => 'A paper boat drifting on a calm pond',
    'duration' => 5,
    'resolution' => '720p',
], ['X-Idempotency-Key: ' . bin2hex(random_bytes(16))]);

$deadline = time() + 1800;
do {
    sleep(10);
    $status = fotohub('GET', '/v1/ai/generate/video/' . rawurlencode($job['job_id']));
} while (in_array($status['status'], ['queued', 'processing'], true) && time() < $deadline);

if ($status['status'] !== 'completed') {
    throw new RuntimeException('Video not ready: ' . ($status['error'] ?? $status['status']));
}
echo $status['video_url'], PHP_EOL;
```

## Verify a webhook

Deliveries carry `X-FotoHub-Signature`, the hex HMAC-SHA256 of the raw request body, keyed with the
secret returned when you [created the webhook](/guides/webhooks).

```php
<?php
$raw = file_get_contents('php://input');
$expected = hash_hmac('sha256', $raw, getenv('FOTOHUB_WEBHOOK_SECRET'));

if (!hash_equals($expected, $_SERVER['HTTP_X_FOTOHUB_SIGNATURE'] ?? '')) {
    http_response_code(401);
    exit;
}

$event = json_decode($raw, true);
error_log($event['event']);
http_response_code(200);
```

## Errors

```php
<?php
require 'fotohub.php';

try {
    fotohub('GET', '/v1/billing/balance');
} catch (FotoHubException $e) {
    match ($e->status) {
        401 => error_log('Check the API key'),
        402 => error_log('Top up the wallet'),
        429 => sleep($e->retryAfter ?? 60),
        default => error_log($e->getMessage()),
    };
}
```

`detail` is a string for some errors and an object with an `error` code for others; see
[Errors](/api/errors). Retry `429` and `5xx` with the same `X-Idempotency-Key`.
