#!/usr/bin/env node
// Asserts the producer-model price tables of guides/pricing.md equal what GET /v1/pricing publishes.
// Usage: node scripts/check-producer-prices.mjs            (live API)
//        node scripts/check-producer-prices.mjs dump.json  (a saved /v1/pricing response)
import { readFileSync } from 'node:fs'

const source = process.argv[2]
const pricing = source
  ? JSON.parse(readFileSync(source, 'utf8'))
  : await (await fetch('https://apis.fotohub.app/v1/pricing')).json()
const page = readFileSync(new URL('../guides/pricing.md', import.meta.url), 'utf8')

const rows = {}
for (const kind of ['image', 'video', 'scene', 'music', 'sfx']) {
  const table = page.split(`<!-- producer-${kind}:start -->`)[1].split(`<!-- producer-${kind}:end -->`)[0]
  for (const line of table.split('\n').filter((l) => l.startsWith('| `'))) {
    const cells = line.split('|').slice(1, -1).map((c) => c.trim())
    rows[cells[0].replaceAll('`', '')] = { kind, price: cells[3], extra: cells[4] ?? '', length: cells[4] ?? '' }
  }
}

const usd = (s) => Number(s.replace('$', ''))
const problems = []
let checked = 0
const same = (id, what, documented, published) => {
  checked++
  if (documented === undefined || Math.abs(documented - published) > 1e-9) {
    problems.push(`${id} ${what}: docs ${documented ?? 'missing'}, /v1/pricing ${published}`)
  }
}

// "1K $0.1 · 2K $0.2" -> { '1k': 0.1, '2k': 0.2 }
const tiersOf = (text) => {
  const out = {}
  for (const m of text.matchAll(/(?:\b(\d+(?:\.\d+)?K|\d+p|2k|\d+ s) )?(\$[0-9.]+)/g)) {
    out[(m[1] ?? '').replace(' ', '').toLowerCase()] = usd(m[2])
  }
  return out
}

// The "Surcharges and variants" cell: "quality `low`: 1K $x · 2K $y; transparent: ...; length `medium`: ..."
// -> { '1k:low': x, ... }. Variant keys of /v1/pricing are "<size>:<option>".
const variantsOf = (text) => {
  const out = {}
  for (const segment of text.split(';')) {
    const m = segment.match(/(?:quality `(\w+)`|length `(\w+)`|skill `(webpage)`|(transparent)):(.*)$/)
    if (!m) continue
    const option = m[1] ?? (m[2] ? `ecommerce-${m[2]}` : m[3] ?? m[4])
    for (const [size, value] of Object.entries(tiersOf(m[5]))) out[`${size}:${option}`] = value
  }
  return out
}
// The option the main price column already shows.
const DEFAULT_VARIANT = ['medium', 'ecommerce-short']

// "seconds | USD" rows: the exact charge of every length of a per-second sound effect.
const bySeconds = {}
for (const m of page.matchAll(/<!-- producer-seconds:(\S+):start -->([\s\S]*?)<!-- producer-seconds:\1:end -->/g)) {
  bySeconds[m[1]] = {}
  for (const c of m[2].matchAll(/(\d+) s \| (\$[0-9.]+)/g)) bySeconds[m[1]][c[1]] = usd(c[2])
}
const section = {}
for (const kind of ['image', 'video', 'scene', 'music', 'sfx']) {
  // the intro paragraph above the table and the table itself
  const [before, after] = page.split(`<!-- producer-${kind}:start -->`)
  section[kind] = before.split('\n### ').pop() + after.split(`<!-- producer-${kind}:end -->`)[0]
}

const fail = (id, what) => problems.push(`${id}: ${what}`)
const checkBilling = (id, row, billing) => {
  checked++
  const text = section[row.kind]
  if (billing.rounding === 'up') {
    if (!/rounded up/.test(text)) fail(id, 'docs do not say the total is rounded up')
    for (const field of ['increment_usd', 'minimum_usd']) {
      if (billing[field] !== undefined && !text.includes(`$${billing[field]}`)) {
        fail(id, `${field} $${billing[field]} missing from the ${row.kind} section`)
      }
    }
  }
  if (billing.billed_unit === 'request' && !/per request|one request returns/.test(`${row.price} ${row.extra}`)) {
    fail(id, 'billed per request, the row does not say so')
  }
  if (billing.billed_unit === 'image' && !/USD per image/.test(text)) fail(id, 'billed per image, the table does not say so')
  if (billing.billed_unit === 'second' && !/per second|\d+ s \$/.test(text)) fail(id, 'billed per second, the docs do not say so')
  const block = billing.billing_block_seconds ?? 1
  const documented = Number(`${row.price} ${row.extra} ${row.length}`.match(/billed in (\d+) s blocks/)?.[1] ?? 1)
  if (block !== documented) fail(id, `billing block: docs ${documented} s, /v1/pricing ${block} s`)
}

const published = Object.entries(pricing.models).filter(([, m]) => m.producer)
for (const [id, model] of published) {
  const row = rows[id]
  if (!row) { problems.push(`${id}: published but not documented`); continue }
  const { output, input_image: inputImage } = model.legs
  // "720p $0.1 · 1080p $0.2", "15 s $0.05 · 30 s $0.09", "$0.04 per request", "$0.005"
  const tiers = tiersOf(row.price)
  if (output.tiers_usd) {
    for (const [tier, value] of Object.entries(output.tiers_usd)) {
      same(id, tier, tiers[tier.toLowerCase()] ?? (tier === 'standard' ? tiers[''] : undefined), value)
    }
  } else {
    same(id, output.unit, usd(row.price.match(/\$[0-9.]+/)[0]), output.price_usd)
  }
  const variants = variantsOf(row.extra)
  for (const [key, value] of Object.entries(output.variants_usd ?? {})) {
    const [size, option] = key.toLowerCase().split(':')
    const documented = variants[`${size}:${option}`] ?? (DEFAULT_VARIANT.includes(option) ? tiers[size] : undefined)
    same(id, `variant ${key}`, documented, value)
  }
  const sold = new Set(Object.keys(output.variants_usd ?? {}).map((k) => k.toLowerCase()))
  for (const key of Object.keys(variants)) {
    if (!sold.has(key)) fail(id, `variant ${key} documented but not published`)
  }
  for (const [seconds, value] of Object.entries(output.charges_usd_by_seconds ?? {})) {
    same(id, `${seconds} s`, bySeconds[id]?.[seconds], value)
  }
  for (const seconds of Object.keys(bySeconds[id] ?? {})) {
    if (output.charges_usd_by_seconds?.[seconds] === undefined) fail(id, `${seconds} s documented but not published`)
  }
  if (output.billing) checkBilling(id, row, output.billing)
  else fail(id, '/v1/pricing publishes no billing rule')
  if (inputImage) {
    const surcharge = row.extra.match(/\+(\$[0-9.]+) per reference image/)
    same(id, 'reference image', surcharge ? usd(surcharge[1]) : undefined, inputImage.price_usd)
  }
}
for (const id of Object.keys(rows)) {
  if (!pricing.models[id]) problems.push(`${id}: documented but not published`)
}

console.log(`${published.length} published models, ${checked} prices checked`)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('docs match /v1/pricing')
