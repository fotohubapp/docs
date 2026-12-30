// Writes llms.txt (an index of the docs) and llms-full.txt (the pages themselves)
// into the build output, from the same sidebar and markdown the site is built
// from, so they cannot drift from it. Runs in `buildEnd` (.vitepress/config.ts).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://docs.fotohub.app';

const INTRO = `# FOTOhub API

> One REST API for images, video, music, speech, 3D and chat. Base URL https://apis.fotohub.app, JSON over HTTPS, \`Authorization: Bearer fh_live_...\`. Prepaid wallet in USD.

- Live model list with prices, no key needed: https://apis.fotohub.app/v1/models (filter: \`?category=image|video|music|audio|chat\`). It is the only source for which models can be called now.
- Machine-readable API description: ${SITE}/openapi.json
- All pages below in one file: ${SITE}/llms-full.txt
- SDKs: \`pip install fotohub\`, \`npm install fotohub\`. Command line: \`npm install -g fotohubapp-cli\`.
- MCP server for AI assistants: https://apis.fotohub.app/mcp
- Always send \`model\`. Default for examples: \`seedream-5-0-260128\` (image).
- Some calls answer at once, others answer 202 with \`job_id\` and \`poll_url\`: poll until \`status\` is \`completed\` or \`failed\`.
`;

const strip = (text) =>
  text
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')
    .replace(/\s*<Badge[^>]*\/>/g, '')
    .trim();

/** First plain sentence after the title. */
const summary = (text) => {
  const line = strip(text)
    .split(/\n\s*\n/)
    .find((l) => /^[A-Za-z*`[]/.test(l.trim()));
  if (!line) return '';
  const plain = line.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*]/g, '').replace(/\s+/g, ' ').trim();
  const first = plain.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain;
  return first.length > 200 ? `${first.slice(0, 197)}...` : first;
};

export function writeLlms(srcDir, outDir, sidebar) {
  const seen = new Set();
  let index = INTRO;
  let full = `${INTRO}\n`;
  const order = ['/guides/', '/api/', '/sdk/', '/integrations/', '/recipes/', '/compute/', '/product/'];
  for (const key of order.filter((k) => sidebar[k])) {
    for (const group of sidebar[key]) {
      const lines = [];
      for (const { text, link } of group.items) {
        const path = link.split('#')[0];
        const file = join(srcDir, `${path}.md`);
        if (seen.has(path) || !existsSync(file)) continue;
        seen.add(path);
        const source = readFileSync(file, 'utf8');
        const about = summary(source);
        lines.push(`- [${text}](${SITE}${path})${about ? `: ${about}` : ''}`);
        full += `\n\n---\nSource: ${SITE}${path}\n\n${strip(source)}\n`;
      }
      if (lines.length) index += `\n## ${group.text}\n\n${lines.join('\n')}\n`;
    }
  }
  index += `\n## Optional\n\n- [Changelog](${SITE}/changelog)\n- [Status](https://status.fotohub.app)\n`;
  writeFileSync(join(outDir, 'llms.txt'), index);
  writeFileSync(join(outDir, 'llms-full.txt'), full);
  return seen.size;
}
