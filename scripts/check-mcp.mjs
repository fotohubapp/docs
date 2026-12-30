// Keeps the MCP pages honest about which tools answer at once and which hand out
// a job id, and about the tool that checks each job. An integrator who waits for
// an id that never comes, or asks the wrong tool about it, has no way to tell the
// documentation is at fault.
//
//   npm run check:mcp                    the pages against each other
//   npm run check:mcp -- tools.json      also against a saved `tools/list` answer
//
// The first check is also part of every production build (see .vitepress/config.ts),
// so it runs no matter which command starts the build.
//
// The source of truth is the "Async Operations" section of api/mcp.md: the table
// of tools that start a job, and the list of tools that never do.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Every backticked tool name in a piece of markdown. */
const toolsIn = (text) => [...text.matchAll(/`([a-z][a-z0-9_]+)(?:\([^`]*\))?`/g)].map((m) => m[1]);

const section = (text, heading, level) => {
  const start = text.indexOf(`\n${heading}\n`);
  if (start === -1) return undefined;
  const body = text.slice(start + heading.length + 2);
  const end = body.search(new RegExp(`^#{1,${level}} `, 'm'));
  return end === -1 ? body : body.slice(0, end);
};

const rows = (text) =>
  text
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|[\s:|-]+\|?$/.test(line))
    .map((line) => line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim()));

/** Does the server's own text say that a call can end with an id instead of a result? */
const handsOutId = (description) => {
  const text = description.replace(/\s+/g, ' ');
  return (
    /\bASYNC\b/.test(text) ||
    /\breturn(s|ed)?\b[^.]{0,30}\b(job|run|render)[ _]?id\b/i.test(text) ||
    /\bstill (running|going|rendering)\b/i.test(text)
  );
};

/**
 * @param {{ reference: string, pages: Record<string, string>, tools?: Array<{name: string, description?: string, inputSchema?: {properties?: object}}> }} input
 * @returns {string[]} problems, empty when everything agrees
 */
export function checkMcpDocs({ reference, pages, tools }) {
  const problems = [];
  const asyncPart = section(reference, '## Async Operations', 2);
  const jobTable = asyncPart && section(`\n${asyncPart}`, '### Tools that start a job', 3);
  const atOnce = asyncPart && section(`\n${asyncPart}`, '### Tools that answer with the finished result', 3);
  if (!jobTable || !atOnce) return ['api/mcp.md: the two lists under "Async Operations" are missing'];

  /** starter → tools that can check its job */
  const checkers = new Map();
  for (const [starters, , check] of rows(jobTable).slice(1)) {
    for (const name of toolsIn(starters)) checkers.set(name, toolsIn(check));
  }
  const synchronous = new Set(toolsIn(atOnce));
  for (const name of synchronous) {
    if (checkers.has(name)) problems.push(`${name}: listed both as starting a job and as answering at once`);
  }

  // The reference section of each tool.
  const documented = new Map();
  const sectionRe = /^#### `([a-z0-9_]+)`[^\n]*\n([\s\S]*?)(?=^#{1,4} |(?![\s\S]))/gm;
  for (const [, name, body] of reference.matchAll(sectionRe)) {
    if (documented.has(name)) problems.push(`${name}: described twice in api/mcp.md`);
    documented.set(name, body);
    const prose = body.replace(/```[\s\S]*?```/g, '');
    const saysAsync = /\*\*async/i.test(prose);
    if (saysAsync && !checkers.has(name)) problems.push(`${name}: called async, but not in the job table`);
    if (synchronous.has(name) && /returns:?\*{0,2} (a |the )?`?job[ _]id/i.test(prose)) {
      problems.push(`${name}: answers at once, but its section promises a job id`);
    }
    if (checkers.has(name)) {
      const named = toolsIn(prose);
      if (!checkers.get(name).some((c) => named.includes(c))) {
        problems.push(`${name}: its section does not name ${checkers.get(name).join(' or ')}`);
      }
      const foreign = named.filter((n) => isChecker(n) && !checkers.get(name).includes(n) && n !== name);
      for (const n of foreign) problems.push(`${name}: its section sends the reader to ${n}`);
    }
  }
  function isChecker(name) {
    return [...checkers.values()].some((list) => list.includes(name));
  }

  // The one-line tables, on every page that has them.
  for (const [page, text] of Object.entries(pages)) {
    for (const cells of rows(text)) {
      const [name] = toolsIn(cells[0] ?? '');
      if (!name || toolsIn(cells[0]).length !== 1) continue;
      const rest = cells.slice(1).join(' ');
      if (synchronous.has(name) && /\basync/i.test(rest)) problems.push(`${page}: ${name} is called async`);
      if (checkers.has(name) && /\bsynchronous/i.test(rest)) problems.push(`${page}: ${name} is called synchronous`);
    }
  }

  if (!tools) return problems;

  // What the server itself advertises.
  const live = new Map(tools.map((t) => [t.name, t]));
  const missing = (name) => !live.has(name);
  const announcedMissing = (name) =>
    reference.split('\n').some((line) => line.includes(`\`${name}\``) && /not registered|where enabled/i.test(line));
  for (const name of new Set([...documented.keys(), ...checkers.keys(), ...[...checkers.values()].flat(), ...synchronous])) {
    if (missing(name) && !announcedMissing(name)) problems.push(`${name}: documented, but the server has no such tool`);
  }
  for (const [name, list] of checkers) {
    const description = live.get(name)?.description;
    if (description === undefined) continue;
    // Some tools check their own job when called again with nothing but its id.
    const own = /again with (only )?`?(job|run)_id/i.test(description.replace(/\s+/g, ' '));
    if (!own && !list.some((c) => description.includes(c))) {
      problems.push(`${name}: the server does not name ${list.join(' or ')} as the tool that checks it`);
    }
  }
  // A job tool the pages never mention: its caller gets an id and cannot find out where to take it.
  const checking = new Set([...checkers.values()].flat());
  for (const [name, { description }] of live) {
    if (checkers.has(name) || synchronous.has(name) || checking.has(name)) continue;
    if (handsOutId(description ?? '')) problems.push(`${name}: the server hands out an id, but the tool is in neither list`);
  }
  for (const name of synchronous) {
    if (/\bASYNC\b/.test(live.get(name)?.description ?? '')) problems.push(`${name}: the server calls it ASYNC`);
  }
  for (const [name, body] of documented) {
    const known = live.get(name)?.inputSchema?.properties;
    const table = known && rows(body).filter((r) => r.length === 5 && r[0] !== 'Parameter');
    for (const [cell] of table || []) {
      const [param] = toolsIn(cell);
      if (param && !(param in known)) problems.push(`${name}: the server has no parameter ${param}`);
    }
  }
  return problems;
}

/** Reads the pages under `root` and checks them. */
export function checkMcpPages(root, tools) {
  const read = (path) => readFileSync(join(root, path), 'utf8');
  const paths = [
    'api/mcp.md',
    'guides/mcp-integration.md',
    ...readdirSync(join(root, 'integrations')).filter((n) => /^mcp.*\.md$/.test(n)).map((n) => `integrations/${n}`),
  ];
  return checkMcpDocs({
    reference: read('api/mcp.md'),
    pages: Object.fromEntries(paths.map((p) => [p, read(p)])),
    tools,
  });
}

/** Vite plugin: a production build stops before it writes pages that contradict each other. */
export function mcpPagesCheck(root) {
  return {
    name: 'mcp-pages-check',
    apply: 'build',
    buildStart() {
      const problems = checkMcpPages(root);
      if (problems.length) throw new Error(`The MCP pages disagree:\n${problems.map((p) => `- ${p}`).join('\n')}`);
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(fileURLToPath(import.meta.url), '..', '..');
  const saved = process.argv[2] && JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const problems = checkMcpPages(root, saved && (saved.result ?? saved).tools);
  for (const problem of problems) console.error(`- ${problem}`);
  console.log(problems.length ? `${problems.length} problem(s) in the MCP pages` : 'MCP pages agree');
  process.exitCode = problems.length ? 1 : 0;
}
