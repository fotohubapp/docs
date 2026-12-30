import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pages = execFileSync('git', ['ls-files', '*.md'], { cwd: root, encoding: 'utf8' }).trim().split('\n');

// An `if` on `sufficient`, `sufficient == true` in jq, `=== true` in TypeScript, `is True` in Python.
const SAYS_COVERED = /\bif\b.*\bsufficient\b|\bsufficient\b["'\]]*\s*(?:={2,3}\s*true|is True)\b/;

/** Code lines that decide "covered" from an estimate, as `page:line: code`. */
function coveredChecks(page, text) {
  let inCode = false;
  return text.split('\n').flatMap((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) inCode = !inCode;
    return inCode && SAYS_COVERED.test(line) ? [`${page}:${i + 1}: ${line.trim()}`] : [];
  });
}

// These lines are copied into scripts that start paid work. An older API version
// answered `true` for a batch it could not fully price whenever the wallet was not
// empty, so an example that skips `priced` can start a batch that is not covered.
test('every example that starts work on a covered estimate also checks `priced`', () => {
  const checks = pages.flatMap((page) => coveredChecks(page, readFileSync(`${root}/${page}`, 'utf8')));
  assert.ok(checks.length >= 3, `expected the TypeScript and Python examples, found ${checks.length}`);
  assert.deepEqual(checks.filter((line) => !/\bpriced\b/.test(line)), []);
});
