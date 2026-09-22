/**
 * Build the searchable emoji index served to the browser.
 *
 * Names and groups come from unicode-emoji-json, search keywords from emojilib,
 * and the whole thing is filtered against the SVGs Twemoji actually ships — so
 * the site can never offer an emoji that would render as a broken image.
 *
 *   node scripts/build-index.mjs
 */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TWEMOJI_VERSION, twemojiCodepoints } from '@choubari/emoji-ascii';

const require = createRequire(import.meta.url);
const byEmoji = require('unicode-emoji-json/data-by-emoji.json');
const keywordsByEmoji = require('emojilib');

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'emoji-index.json');

/** The set of codepoint filenames Twemoji ships, e.g. `1f440`. */
async function fetchTwemojiAssets() {
  const url = `https://api.github.com/repos/jdecked/twemoji/git/trees/v${TWEMOJI_VERSION}?recursive=1`;
  const res = await fetch(url, { headers: { accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`GitHub tree request failed: ${res.status} ${res.statusText}`);

  const { tree, truncated } = await res.json();
  if (truncated) throw new Error('GitHub truncated the tree listing; cannot trust the asset set');

  const names = tree
    .filter((node) => node.path.startsWith('assets/svg/') && node.path.endsWith('.svg'))
    .map((node) => node.path.slice('assets/svg/'.length, -'.svg'.length));

  return new Set(names);
}

const assets = await fetchTwemojiAssets();

const entries = [];
let skipped = 0;

for (const [emoji, meta] of Object.entries(byEmoji)) {
  if (!assets.has(twemojiCodepoints(emoji))) {
    skipped++;
    continue;
  }

  // `name` already carries the most useful words; keep keywords that add
  // something, and drop emojilib's leading slug since it duplicates the name.
  const extra = (keywordsByEmoji[emoji] ?? [])
    .slice(1)
    .map((word) => word.replace(/_/g, ' '))
    .filter((word) => !meta.name.includes(word));

  entries.push({
    e: emoji,
    n: meta.name,
    g: meta.group,
    k: [...new Set(extra)].join(' '),
  });
}

const index = { twemoji: TWEMOJI_VERSION, count: entries.length, emoji: entries };
await writeFile(OUT, JSON.stringify(index), 'utf8');

console.log(
  `Wrote ${entries.length} emoji to ${OUT} (${skipped} skipped: no Twemoji ${TWEMOJI_VERSION} artwork)`,
);
