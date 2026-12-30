# Token-Based Billing

Two kinds of model are billed by tokens: chat models and Seedance video. Image models are billed per
delivered image. All charges are in USD and come from your prepaid wallet, at the rates published by
[`GET /v1/pricing`](https://apis.fotohub.app/v1/pricing).

## Chat models

Input and output tokens are rated separately:

```
cost_usd = input_tokens / 1,000,000 x input_rate + output_tokens / 1,000,000 x output_rate
```

| Model | Input $/1M | Output $/1M |
|-------|-----------:|------------:|
| `gpt-6.2-sol` | 2.00 | 10.00 |
| `gpt-6.1-terra` | 1.00 | 5.00 |
| `gpt-6-luna` | 0.10 | 0.50 |
| `gpt-5.6-sol` | 5.00 | 30.00 |
| `gpt-5.6-terra` | 2.00 | 12.00 |
| `gpt-5.6-luna` | 0.20 | 1.20 |
| `gpt-5.4` | 2.50 | 15.00 |
| `gpt-5.4-mini` | 0.75 | 4.50 |

The wallet is checked before the model runs and charged after it, from the real token counts. If an answer
costs more than the wallet holds, `billing.uncollected_usd` says by how much and further requests are refused
until you top up.

## Seedance video

Billed per 1,000 output tokens:

```
tokens = floor(tokens_per_frame x (24 x seconds + 1))
tokens_per_frame = frame width x height / 1024
```

For example, `seedance-2-0-mini` at 720p for 5 seconds is 900 x 121 = 108,900 tokens at $0.0035 per 1K, which
is $0.38115. Rates per model are in the [pricing guide](/guides/pricing#seedance-priced-per-output-token).

## Image models are not billed by tokens

Seedream models are priced per image. `dola-seedream-5-0-pro-260628` has two legs, $0.003 input plus $0.045
output up to 2.61 MP or $0.09 above it. The image response may report `usage.output_tokens` and
`billing.cost_breakdown`; the price comes from the per-image rate.

## Billing response

A billed response carries:

```json
{
  "cost_usd": 0.000195,
  "currency": "USD",
  "billing": {
    "cost_usd": 0.000195,
    "balance_usd": 49.952,
    "currency": "USD",
    "method": "wallet",
    "model": "prepaid"
  }
}
```

Chat responses also carry `billing.legs`, one entry per priced leg, and `usage` with the token counts.

## Estimating first

`POST /v1/billing/estimate` prices operations before you run them. See [Billing](/api/billing).
