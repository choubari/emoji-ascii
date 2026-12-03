#!/usr/bin/env node
/**
 * Crash test: every emoji in the Unicode dataset, through the real pipeline.
 *
 * - Every RGI emoji must pass `isEmoji`.
 * - Every emoji Twemoji draws must render, in every mode, at small, medium
 *   and large sizes, with no blank output and no junk characters.
 * - Every flag must animate with `wave`, and its frames must actually move.
 * - Every emoji Twemoji does not draw must fail with UNSUPPORTED_EMOJI.
 *
 * SVGs are cached on disk, so only the first run touches the network.
 *
 *   node scripts/crash-test.mjs [--only flags] [--limit 200]
 *
 * Writes a JSON report to crash-report.json and exits non-zero on any failure.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  EmojiAsciiError,
  TWEMOJI_VERSION,
  emojiToAnimation,
  emojiToAscii,
  isEmoji,
  twemojiCodepoints,
} from '../packages/emoji-ascii/dist/node.js';

const require = createRequire(new URL('../apps/web/package.json', import.meta.url));
const dataset = require('unicode-emoji-json/data-by-emoji.json');

const { values } = parseArgs({
  options: { only: { type: 'string' }, limit: { type: 'string' }, out: { type: 'string', default: 'crash-report.json' } },
});

const CACHE = join(tmpdir(), `emoji-ascii-crash-${TWEMOJI_VERSION}`);
await mkdir(CACHE, { recursive: true });

/** fetch with an on-disk cache; 404s are cached too. */
async function cachedFetch(url) {
  const file = join(CACHE, encodeURIComponent(url));
  try {
    const raw = await readFile(file, 'utf8');
    const { status, body } = JSON.parse(raw);
    return new Response(body, { status });
  } catch {}
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url);
      const body = await res.text();
      if (res.status === 200 || res.status === 404) {
        await writeFile(file, JSON.stringify({ status: res.status, body }));
      }
      return new Response(body, { status: res.status });
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }
}

const JUNK = /undefined|NaN|null|�/;
const failures = [];
const timings = [];
const stats = { emoji: 0, supported: 0, unsupported: 0, flags: 0, renders: 0 };

function fail(emoji, stage, message) {
  failures.push({ emoji, codepoints: twemojiCodepoints(emoji), stage, message });
}

function checkArt(emoji, stage, art, columns) {
  if (art.columns !== columns) return fail(emoji, stage, `expected ${columns} columns, got ${art.columns}`);
  if (art.cells.length !== art.rows) return fail(emoji, stage, 'row count mismatch');
  if (art.cells.some((row) => row.length !== columns)) return fail(emoji, stage, 'ragged rows');
  const ink = art.text.replace(/\s/g, '').length;
  if (ink < Math.max(3, (columns * art.rows) / 200)) fail(emoji, stage, `nearly blank (${ink} glyphs)`);
  if (JUNK.test(art.text)) fail(emoji, stage, 'junk characters in output');
}

let entries = Object.entries(dataset);
const isFlag = ([, meta]) => meta.group === 'Flags' && meta.subgroup !== 'flag';
if (values.only === 'flags') entries = entries.filter(isFlag);
if (values.limit) entries = entries.slice(0, Number(values.limit));

const started = performance.now();

// Fetch concurrently (network-bound), then render one at a time (CPU-bound),
// so the timings mean something.
let cursor = 0;
await Promise.all(
  Array.from({ length: 16 }, async () => {
    while (cursor < entries.length) {
      const [emoji] = entries[cursor++];
      if (isEmoji(emoji)) await cachedFetch(`https://cdn.jsdelivr.net/gh/jdecked/twemoji@${TWEMOJI_VERSION}/assets/svg/${twemojiCodepoints(emoji)}.svg`);
    }
  }),
);

{
  for (const [emoji, meta] of entries) {
    stats.emoji++;
    if (!isEmoji(emoji)) fail(emoji, 'isEmoji', 'rejected a dataset emoji');

    let art;
    const t0 = performance.now();
    try {
      art = await emojiToAscii(emoji, { columns: 64, fetch: cachedFetch });
    } catch (error) {
      if (error instanceof EmojiAsciiError && error.code === 'UNSUPPORTED_EMOJI') {
        stats.unsupported++;
        continue;
      }
      fail(emoji, 'load', `${error?.code ?? ''} ${error?.message ?? error}`);
      continue;
    }
    timings.push(performance.now() - t0);
    stats.supported++;
    checkArt(emoji, 'shape@64', art, 64);

    for (const [stage, opts] of [
      ['shape@24', { columns: 24 }],
      ['shape@120', { columns: 120, color: 'original' }],
      ['ramp@64', { columns: 64, mode: 'ramp', dither: 'floyd-steinberg' }],
      ['braille@64', { columns: 64, mode: 'braille' }],
      ['quadrants@64', { columns: 64, mode: 'quadrants' }],
      ['outline@64', { columns: 64, fill: 0, edges: 1, charset: 'lines' }],
      ['invert@64', { columns: 64, invert: true, rotate: 30 }],
    ]) {
      try {
        checkArt(emoji, stage, await emojiToAscii(emoji, { ...opts, fetch: cachedFetch }), opts.columns);
        stats.renders++;
      } catch (error) {
        fail(emoji, stage, String(error?.message ?? error));
      }
    }

    if (isFlag([emoji, meta])) {
      stats.flags++;
      try {
        const anim = await emojiToAnimation(emoji, {
          columns: 48,
          effect: 'wave',
          frames: 8,
          color: 'original',
          fetch: cachedFetch,
        });
        anim.frames.forEach((f, i) => checkArt(emoji, `wave#${i}`, f, 48));
        if (new Set(anim.frames.map((f) => f.text)).size < 4) fail(emoji, 'wave', 'flag barely moves');
      } catch (error) {
        fail(emoji, 'wave', String(error?.message ?? error));
      }
    }
    if (stats.emoji % 200 === 0) process.stderr.write(`  ${stats.emoji}/${entries.length}\n`);
  }
}

timings.sort((a, b) => a - b);
const pct = (q) => timings[Math.min(timings.length - 1, Math.floor(timings.length * q))]?.toFixed(1);
const report = {
  twemoji: TWEMOJI_VERSION,
  seconds: ((performance.now() - started) / 1000).toFixed(1),
  ...stats,
  renderMs: { p50: pct(0.5), p95: pct(0.95), max: pct(1) },
  failures,
};
await writeFile(values.out, JSON.stringify(report, null, 2));

console.log(
  `${stats.emoji} emoji · ${stats.supported} supported · ${stats.unsupported} awaiting artwork · ` +
    `${stats.flags} flags waved · ${stats.renders} extra renders · ${failures.length} failures · ${report.seconds}s`,
);
console.log(`render @64 cols: p50 ${report.renderMs.p50}ms, p95 ${report.renderMs.p95}ms`);
for (const f of failures.slice(0, 20)) console.log(`  ✗ ${f.emoji} (${f.codepoints}) ${f.stage}: ${f.message}`);
process.exitCode = failures.length ? 1 : 0;
