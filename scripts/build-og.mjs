#!/usr/bin/env node
/**
 * Render the social card (Open Graph / Twitter) for the studio: real ASCII art
 * from the library next to the name and tagline, as a 1200x630 PNG.
 *
 *   pnpm --filter emoji-ascii build && node scripts/build-og.mjs
 *
 * Writes apps/web/public/og.png. Uses the system's monospace and sans fonts.
 */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { emojiToAscii } from '../packages/emoji-ascii/dist/node.js';

const require = createRequire(new URL('../packages/emoji-ascii/package.json', import.meta.url));
const { Resvg } = require('@resvg/resvg-js');

const W = 1200;
const H = 630;
const art = await emojiToAscii('🦊', { columns: 48, color: 'original' });

// The art: 1:2 cells, every line pinned to the grid with textLength.
const FONT = 15;
const ADV = FONT * 0.6;
const LINE = ADV * 2;
const artW = art.columns * ADV;
const artH = art.rows * LINE;
const ax = W - artW - 70;
const ay = (H - artH) / 2;

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const rows = art.cells
  .map((cells, y) => {
    let out = '';
    let run = '';
    let color;
    const flush = () => {
      if (run) out += color ? `<tspan fill="${color}">${esc(run)}</tspan>` : esc(run);
      run = '';
    };
    for (const c of cells) {
      const next = c.char === ' ' ? color : c.color;
      if (next !== color) {
        flush();
        color = next;
      }
      run += c.char;
    }
    flush();
    return out.trim()
      ? `<text x="${ax}" y="${ay + (y + 0.8) * LINE}" textLength="${artW}" lengthAdjust="spacingAndGlyphs" xml:space="preserve">${out}</text>`
      : '';
  })
  .join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#0b0c0f"/>
  <g font-family="Menlo, monospace" font-size="${FONT}" fill="#ecedf0">${rows}</g>
  <g font-family="Menlo, monospace">
    <rect x="80" y="214" width="44" height="44" rx="7" fill="#4d7cff"/>
    <text x="102" y="243" font-size="17" font-weight="700" fill="#fff" text-anchor="middle">{:}</text>
    <text x="140" y="249" font-size="38" font-weight="700" fill="#ecedf0">emoji-ascii</text>
  </g>
  <g font-family="Helvetica Neue, Helvetica, Arial, sans-serif" fill="#ecedf0">
    <text x="80" y="330" font-size="46" font-weight="700">Turn any emoji into</text>
    <text x="80" y="388" font-size="46" font-weight="700">ASCII art.</text>
    <text x="80" y="442" font-size="24" fill="#9a9ea8">Still or animated. Any framework, Node or the terminal.</text>
    <text x="80" y="530" font-size="20" fill="#636873">ascii.choubari.com</text>
  </g>
</svg>`;

const png = new Resvg(svg, { font: { loadSystemFonts: true, defaultFontFamily: 'Menlo' } }).render().asPng();
await writeFile(new URL('../apps/web/public/og.png', import.meta.url), png);
console.log(`og.png ${(png.length / 1024).toFixed(0)} KB`);
