import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkMcpDocs, mcpPagesCheck } from './check-mcp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

const page = readFileSync(new URL('../api/mcp.md', import.meta.url), 'utf8');

/** What a server advertises, cut down to the tools these tests are about. */
const server = [
  { name: 'generate_music', description: 'SYNCHRONOUS — returns the finished audio_url.' },
  { name: 'generate_video', description: 'ASYNC. Use get_job_status to poll.' },
  { name: 'get_job_status', description: 'Check a video job.' },
  { name: 'create_training_job', description: 'ASYNC. Poll with get_training_status.' },
  { name: 'get_training_status', description: 'Check a training job.' },
];

const reference = `# MCP

#### \`generate_music\`

**Synchronous** — returns the finished file and no job id.

#### \`generate_video\`

**Async** — returns a \`job_id\`. Check it with \`get_job_status\`.

#### \`create_training_job\`

**Async** — returns a \`job_id\`. Check it with \`get_training_status\`.

## Async Operations

### Tools that start a job

| Started by | Returns | Check it with |
|---|---|---|
| \`generate_video\` | Job id | \`get_job_status\` |
| \`create_training_job\` | Job id | \`get_training_status\` |

### Tools that answer with the finished result

- \`generate_music\`

## Errors
`;

const check = (text, tools = server, pages = {}) => checkMcpDocs({ reference: text, pages, tools });

test('accepts pages that match the server', () => {
  assert.deepEqual(check(reference), []);
});

test('the published page covers music, video and training', () => {
  assert.deepEqual(checkMcpDocs({ reference: page, pages: { 'api/mcp.md': page } }), []);
  const jobs = page.slice(page.indexOf('### Tools that start a job'));
  assert.match(jobs, /`generate_video`[^\n]*`get_job_status`/);
  assert.match(jobs, /`create_training_job`[^\n]*`get_training_status`/);
  assert.match(jobs, /`run_app`[^\n]*`run_app\(run_id=/);
  assert.match(jobs.slice(jobs.indexOf('### Tools that answer')), /`generate_music`/);
});

test('rejects music described as a job', () => {
  const wrong = reference.replace('**Synchronous** — returns the finished file and no job id.', '**Async** — returns `job_id`.');
  assert.match(check(wrong).join('\n'), /generate_music: called async/);
  const row = { 'other.md': '| `generate_music` | Music from a description (async) |\n' };
  assert.match(check(reference, server, row).join('\n'), /other\.md: generate_music is called async/);
});

test('rejects training sent to the general status tool', () => {
  const wrong = reference.replace('Check it with `get_training_status`.', 'Check it with `get_job_status`.');
  const problems = check(wrong).join('\n');
  assert.match(problems, /create_training_job: its section does not name get_training_status/);
  assert.match(problems, /create_training_job: its section sends the reader to get_job_status/);
});

test('rejects a tool the server does not have, unless the page says so', () => {
  const without = server.filter((t) => !t.name.includes('training'));
  assert.match(check(reference, without).join('\n'), /create_training_job: documented, but the server has no such tool/);
  const said = reference.replace('| `create_training_job` | Job id |', '| `create_training_job` (not registered) | Job id |');
  assert.deepEqual(check(said, without), []);
});

test('rejects a job the server checks with another tool', () => {
  const moved = server.map((t) => (t.name === 'generate_video' ? { ...t, description: 'ASYNC. Poll get_video_job.' } : t));
  assert.match(check(reference, moved).join('\n'), /generate_video: the server does not name get_job_status/);
});

test('reports a server tool that hands out an id the page never mentions', () => {
  const app = (description) => [...server, { name: 'run_app', description }];
  const missing = /run_app: the server hands out an id, but the tool is in neither list/;
  for (const description of [
    'ASYNC. Runs an app.',
    'Runs an app. A run that is still going returns its\n`run_id`: call `run_app(run_id=...)` to check it again.',
    'Runs an app. Returns the run id and status.',
  ]) {
    assert.match(check(reference, app(description)).join('\n'), missing);
  }
  // Taking an id, or listing them, is not handing one out.
  assert.deepEqual(check(reference, app('Cancel a job by its job_id. Free.')), []);

  const row = '| `create_training_job` | Job id | `get_training_status` |\n';
  const said = reference.replace(row, `${row}| \`run_app\` | Run id | \`run_app(run_id="...")\` |\n`);
  assert.deepEqual(check(said, app('A run that is still going returns its `run_id`: call `run_app(run_id=...)`.')), []);
});

test('a production build stops on pages that contradict each other', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-pages-'));
  t.after(() => rmSync(dir, { recursive: true }));
  for (const part of ['api', 'guides', 'integrations']) cpSync(join(root, part), join(dir, part), { recursive: true });
  mcpPagesCheck(dir).buildStart();

  writeFileSync(join(dir, 'integrations/mcp-extra.md'), '| `generate_music` | Music from a description (async) |\n');
  assert.throws(() => mcpPagesCheck(dir).buildStart(), /mcp-extra\.md: generate_music is called async/);

  // The build itself needs the installed packages, so this only pins that the config uses the check.
  assert.match(readFileSync(join(root, '.vitepress/config.ts'), 'utf8'), /plugins: \[mcpPagesCheck\(/);
});
