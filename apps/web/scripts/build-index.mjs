/**
 * Build the searchable emoji index served to the browser.
 *
 * Names and groups come from unicode-emoji-json, search keywords from emojilib,
 * and each entry is checked against the SVGs Twemoji actually ships. Emoji
 * without artwork are kept but flagged `u: 1`, so new emoji show up as
 * "not supported yet" with a request link rather than silently missing.
 *
 *   node scripts/build-index.mjs
 */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TWEMOJI_VERSION, twemojiCodepoints } from 'emoji-ascii';

const require = createRequire(import.meta.url);
const byEmoji = require('unicode-emoji-json/data-by-emoji.json');
const keywordsByEmoji = require('emojilib');

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'emoji-index.json');

/** The set of codepoint filenames Twemoji ships, e.g. `1f440`. */
async function fetchTwemojiAssets() {
  const url = `https://api.github.com/repos/jdecked/twemoji/git/trees/v${TWEMOJI_VERSION}?recursive=1`;
  const headers = { accept: 'application/vnd.github+json' };
  // Optional: CI passes its token to avoid the anonymous rate limit.
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(url, { headers });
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
  // Emoji Twemoji has not drawn yet stay listed, flagged, so the studio can
  // say "not supported yet" instead of pretending they do not exist.
  const supported = assets.has(twemojiCodepoints(emoji));
  if (!supported) skipped++;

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
    ...(supported ? {} : { u: 1 }),
  });
}

const index = {
  twemoji: TWEMOJI_VERSION,
  unicode: require('unicode-emoji-json/package.json').version,
  count: entries.length,
  supported: entries.length - skipped,
  emoji: entries,
};
await writeFile(OUT, JSON.stringify(index), 'utf8');

console.log(
  `Wrote ${entries.length} emoji to ${OUT} (${skipped} flagged unsupported: no Twemoji ${TWEMOJI_VERSION} artwork yet)`,
);
