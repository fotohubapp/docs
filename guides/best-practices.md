# Best Practices

Production-ready patterns for integrating with FOTOhub API.

## Authentication

- **Use environment variables** — Never hardcode API keys in source code
- **Rotate keys regularly** — Set expiration dates
- **Use scoped keys** — Only grant permissions the key actually needs
- **Restrict keys** — Use IP and referrer restrictions where they fit

## Error Handling

- **Always handle 402** — The prepaid USD wallet can run dry mid-session. This is
  about the wallet, not fotohub.app subscription credits -- the two are separate
  balances and a key never spends the latter.
- **Implement retries** — Use exponential backoff for 429 and 5xx errors
- **Use idempotency keys** — Prevent duplicate billing on network retries
- **Log the request ID** — Present as the `X-Request-Id` response header on every
  call; only duplicated into the error body on a `500`.

```python
import time
from fotohub import RateLimitError, InsufficientFundsError

def generate_safe(client, prompt, max_retries=3):
    for attempt in range(max_retries + 1):
        try:
            return client.generate_image(prompt=prompt, model="seedream-5-0-260128")
        except RateLimitError as e:
            if attempt < max_retries:
                time.sleep(e.retry_after or 60)
            else:
                raise
        except InsufficientFundsError as e:
            # Nothing was charged. Alert ops team, don't retry.
            print(f"Wallet empty: need ${e.shortfall_usd} more")
            raise
```

## Performance

- **Batch when possible** — Use `num_images: 4` instead of 4 calls
- **Use webhooks over polling** — For async operations (video generation)
- **Cache model listings** — `/v1/models` changes infrequently

## Cost Optimization

- **Monitor with webhooks** — Subscribe to `billing.charged` and `billing.insufficient_funds` (the full list is `GET /v1/console/webhooks/events`; see [Webhooks](/api/webhooks#available-events))
- **Set hard limits** — Configure per-project spending caps in Console
- **Use appropriate models** — Do not use a 4K model or size when 1K is enough
- **Check before a batch** — `POST /v1/billing/estimate`; start only when both `sufficient` and `priced` are true

## Security

- **Verify webhook signatures** — Always validate HMAC before processing
- **Use HTTPS everywhere** — For API calls and webhook endpoints
- **Audit key usage** — Review access logs in Console regularly
- **Don't expose keys to clients** — Proxy through your backend

## Model Selection

| Use Case | Recommended Model |
|----------|-------------------|
| General images, text in images | `seedream-5-0-260128` |
| Lowest-cost images | `grok-imagine-image` |
| Larger images, up to 4K | `flux-2-pro` |
| Budget video | `seedance-2-0-mini` |
| Higher quality video | `veo-3.1`, `seedance-2-0-pro` |
| Fast, cheap chat | `gpt-6-luna` |
| Hard reasoning | `gpt-6.2-sol` |

Current prices: `GET https://apis.fotohub.app/v1/pricing`.
