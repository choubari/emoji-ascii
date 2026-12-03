/**
 * Generate public/llms.txt (an index) and public/llms-full.txt (every docs
 * page) from the Markdown in /docs, so AI assistants get the same truth as
 * the docs site. Runs before every build.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../../../', import.meta.url).pathname;
const docs = join(root, 'docs');
const out = new URL('../public/', import.meta.url).pathname;
const SITE = process.env.SITE_URL ?? 'https://ascii.choubari.com';

const files = (await readdir(docs)).filter((f) => f.endsWith('.md')).sort();
const pages = await Promise.all(
  files.map(async (f) => {
    const body = await readFile(join(docs, f), 'utf8');
    const slug = f.replace(/^\d+-/, '').replace(/\.md$/, '');
    const title = /^#\s+(.+)$/m.exec(body)?.[1] ?? slug;
    const summary = body.split('\n\n').find((p) => p && !p.startsWith('#') && !p.startsWith('```'))?.replace(/\n/g, ' ') ?? '';
    return { slug, title, body, summary };
  }),
);

const index = `# emoji-ascii

> Turn emoji (and only emoji) into ASCII art — still or animated — in any framework, in Node, or in a terminal. Zero dependencies.

Install: \`npm i emoji-ascii\` (Node also needs the optional \`@resvg/resvg-js\`).

Key rules: input must be a single emoji (check with \`isEmoji\`); render output in a monospace font at \`line-height: 2ch\` (an exact 1:2 cell in any monospace font) with \`white-space: pre\`; handle \`EmojiAsciiError\` by \`code\` (\`NOT_AN_EMOJI\`, \`UNSUPPORTED_EMOJI\`, \`LOAD_FAILED\`).

## Docs

${pages.map((p) => `- [${p.title}](${SITE}/docs/${p.slug}): ${p.summary.slice(0, 160)}`).join('\n')}

## Full text

- [llms-full.txt](${SITE}/llms-full.txt): every docs page in one file
`;

const full = pages.map((p) => p.body.trim()).join('\n\n---\n\n');
await writeFile(join(out, 'llms.txt'), index);
await writeFile(join(out, 'llms-full.txt'), `${full}\n`);
console.log(`llms.txt: ${pages.length} pages`);
