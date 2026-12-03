#!/usr/bin/env node
/**
 * Render the curated gallery to animated SVGs.
 *
 * Each SVG holds every frame of a loop and flips between them with CSS, so it
 * plays anywhere an image can go — including a GitHub README. The same files
 * (and a manifest) feed the studio's Gallery page.
 *
 *   pnpm --filter emoji-ascii build && node scripts/build-gallery.mjs
 *
 * Writes apps/web/public/gallery/<id>.svg and apps/web/src/gallery.json.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { emojiToAnimation, emojiToAscii } from '../packages/emoji-ascii/dist/node.js';

const OUT = new URL('../apps/web/public/gallery/', import.meta.url);
const MANIFEST = new URL('../apps/web/src/gallery.json', import.meta.url);

/** The curated set. `query` is the studio link that reproduces each one. */
const ITEMS = [
  { id: 'rocket', title: 'Rocket launch', emoji: '🚀', options: { effect: ['fly', 'trail', 'stars'] }, query: 'fx=fly+trail+stars' },
  { id: 'morocco', title: 'Waving flag', emoji: '🇲🇦', options: { effect: 'wave' }, query: 'fx=wave' },
  { id: 'heart', title: 'Heartbeat', emoji: '❤️', options: { effect: ['pulse', 'sparkle'] }, query: 'fx=pulse+sparkle' },
  { id: 'coin', title: 'Coin flip', emoji: '🪙', options: { effect: 'spin' }, query: 'fx=spin' },
  { id: 'fox', title: 'Line drawing', emoji: '🦊', options: { fill: 0, edges: 1, charset: 'lines', depth: 0 }, query: 'cs=lines&f=0&ed=1&dp=0' },
  { id: 'fire', title: 'Campfire', emoji: '🔥', options: { effect: ['sway', 'sparkle'] }, query: 'fx=sway+sparkle' },
  { id: 'robot', title: 'Glitch', emoji: '🤖', options: { effect: 'glitch' }, query: 'fx=glitch' },
  { id: 'earth', title: 'Spinning globe', emoji: '🌍', options: { effect: 'spin', mode: 'quadrants' }, query: 'fx=spin&m=quadrants' },
  { id: 'cat', title: 'Braille', emoji: '🐱', options: { mode: 'braille', columns: 64 }, query: 'm=braille' },
  { id: 'gem', title: 'Shimmer', emoji: '💎', options: { effect: 'shimmer' }, query: 'fx=shimmer' },
  { id: 'wave', title: 'Hello', emoji: '👋', options: { effect: 'wobble' }, query: 'fx=wobble' },
  { id: 'ghost', title: 'Reveal', emoji: '👻', options: { effect: 'reveal' }, query: 'fx=reveal' },
];

const FONT = 10;
const ADVANCE = FONT * 0.6;
// A line two glyphs tall: the 1:2 cell the art is drawn for.
const LINE = ADVANCE * 2;
const PAD = 14;

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/**
 * Round a color to 16 levels per channel. Invisible at this size, and it lets
 * neighbouring characters share one span: files shrink by more than half.
 */
const quantize = (hex) =>
  hex &&
  '#' +
    [1, 3, 5]
      .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) / 17).toString(16))
      .join('');

/** One row as text, with runs of one color in one tspan. */
function row(cells) {
  let out = '';
  let run = '';
  let color;
  const flush = () => {
    if (!run) return;
    out += color ? `<tspan fill="${color}">${esc(run)}</tspan>` : esc(run);
    run = '';
  };
  for (const c of cells) {
    const next = c.char === ' ' ? color : quantize(c.color);
    if (next !== color) {
      flush();
      color = next;
    }
    run += c.char;
  }
  flush();
  return out;
}

function frameGroup(art, i, n, seconds) {
  const lines = art.cells
    .map((cells, y) =>
      cells.some((c) => c.char !== ' ')
        ? // textLength pins every line to the exact grid, whatever font the viewer has.
          `<text x="${PAD}" y="${PAD + (y + 0.8) * LINE}" textLength="${art.columns * ADVANCE}" lengthAdjust="spacingAndGlyphs">${row(cells)}</text>`
        : '',
    )
    .join('');
  if (n === 1) return `<g>${lines}</g>`;
  const delay = ((i / n) * seconds - seconds).toFixed(4);
  return `<g class="f" style="animation-delay:${delay}s">${lines}</g>`;
}

function svg(frames, fps, label) {
  const { columns, rows } = frames[0];
  const width = columns * ADVANCE + PAD * 2;
  const height = rows * LINE + PAD * 2;
  const n = frames.length;
  const seconds = n / fps;
  const style =
    n > 1
      ? `.f{visibility:hidden;animation:p ${seconds.toFixed(4)}s infinite}` +
        `@keyframes p{0%{visibility:visible}${(100 / n).toFixed(4)}%{visibility:hidden}100%{visibility:hidden}}` +
        `@media (prefers-reduced-motion:reduce){.f{animation:none}.f:first-of-type{visibility:visible}}`
      : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(label)}">
<style>text{font:${FONT}px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;fill:#e9ebf1}${style}</style>
<rect width="100%" height="100%" rx="12" fill="#0b0c0f"/>
${frames.map((f, i) => frameGroup(f, i, n, seconds)).join('\n')}
</svg>
`;
}

await mkdir(OUT, { recursive: true });
const manifest = [];
for (const item of ITEMS) {
  const options = { columns: 48, color: 'original', frames: 24, ...item.options };
  const label = `${item.emoji} ${item.title}, as ASCII art`;
  let body;
  if (options.effect) {
    const anim = await emojiToAnimation(item.emoji, options);
    body = svg(anim.frames, anim.fps, label);
  } else {
    body = svg([await emojiToAscii(item.emoji, options)], 1, label);
  }
  await writeFile(new URL(`${item.id}.svg`, OUT), body);
  manifest.push({ id: item.id, title: item.title, emoji: item.emoji, query: `e=${encodeURIComponent(item.emoji)}&${item.query}`, options: item.options });
  console.log(`${item.id}.svg  ${(body.length / 1024).toFixed(0)} KB`);
}
await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
