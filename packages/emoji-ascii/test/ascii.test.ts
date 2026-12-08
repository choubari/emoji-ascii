import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rasterToAscii, rowsForColumns } from '../dist/ascii.js';
import { animateRaster, animationToText, EFFECTS } from '../dist/animate.js';
import { CHARSETS, RAMPS } from '../dist/ramps.js';
import { toAnsi, toHtml } from '../dist/render.js';
import { twemojiCodepoints } from '../dist/twemoji.js';
import type { AsciiOptions, Raster } from '../dist/types.js';

/** Build a raster from a picture: `.` transparent, `0`-`9` grey, `R` red. */
function raster(rows: string[]): Raster {
  const height = rows.length;
  const width = rows[0]!.length;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const i = (y * width + x) * 4;
      if (ch === '.') return;
      const [r, g, b] = ch === 'R' ? [255, 0, 0] : Array(3).fill((+ch / 9) * 255);
      data.set([r!, g!, b!, 255], i);
    }),
  );
  return { width, height, data };
}

/** A white shape on transparent, from a predicate over 0-1 coordinates. */
function shape(w: number, h: number, inside: (u: number, v: number) => boolean): Raster {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (inside((x + 0.5) / w, (y + 0.5) / h)) data.set([255, 255, 255, 255], (y * w + x) * 4);
    }
  }
  return { width: w, height: h, data };
}

/** The classic engine: plain brightness lookup, no tone or edge processing. */
const PLAIN: AsciiOptions = {
  mode: 'ramp',
  charAspect: 1,
  normalize: false,
  detail: 0,
  depth: 0,
  edges: 0,
  fill: 1,
};

const ESC = '\u001b';

// --- Geometry ----------------------------------------------------------------

test('transparent pixels become blanks in every mode', () => {
  for (const mode of ['shape', 'ramp', 'braille', 'quadrants'] as const) {
    const art = rasterToAscii(raster(['....', '....']), { columns: 4, charAspect: 1, mode });
    assert.equal(art.text, '\n', mode);
  }
});

test('aspect ratio accounts for the tall character cell', () => {
  assert.equal(rowsForColumns({ width: 100, height: 100 }, 80, 0.5), 40);
  assert.equal(rowsForColumns({ width: 100, height: 50 }, 80, 0.5), 20);
});

test('output does not depend on the input resolution', () => {
  const opts = { ...PLAIN, columns: 1 };
  const small = rasterToAscii(raster(['99', '99']), opts);
  const large = rasterToAscii(raster(['9999', '9999', '9999', '9999']), opts);
  assert.equal(small.text, large.text);
});

// --- Ramp mode ---------------------------------------------------------------

test('ramp: brightness selects a denser character, and invert flips that', () => {
  // Wide enough that each cell covers several pixels, so resampling at the
  // seam between them does not bleed into the result.
  const src = raster(['00009999']);
  const opts = { ...PLAIN, columns: 2, charAspect: 0.25, ramp: 'standard' } as const;
  assert.equal(rasterToAscii(src, opts).cells[0]!.map((c) => c.char).join(''), ' @');
  assert.equal(
    rasterToAscii(src, { ...opts, invert: true }).cells[0]!.map((c) => c.char).join(''),
    '@ ',
  );
});

test('every ramp starts with a blank so silhouettes stay clean', () => {
  for (const [name, chars] of Object.entries(RAMPS)) {
    assert.equal(chars[0], ' ', `ramp ${name} must start with a space`);
  }
});

test('dithering never sprinkles ink into the transparent surround', () => {
  const src = shape(64, 64, (u, v) => (u - 0.5) ** 2 + (v - 0.5) ** 2 < 0.09);
  for (const dither of ['floyd-steinberg', 'atkinson', 'ordered'] as const) {
    const art = rasterToAscii(src, { ...PLAIN, columns: 16, dither, fill: 0.5 });
    assert.equal(art.cells[0]!.every((c) => c.char === ' '), true, dither);
    assert.equal(art.cells.at(-1)!.every((c) => c.char === ' '), true, dither);
  }
});

// --- Shape mode --------------------------------------------------------------

test('shape: glyphs follow the direction of an edge', () => {
  // One character cell, 1 wide by 2 tall.
  const opts: AsciiOptions = { columns: 1, fill: 1, edges: 0, depth: 0, detail: 0 };
  const pick = (f: (u: number, v: number) => boolean) => rasterToAscii(shape(40, 80, f), opts).text;
  assert.match(pick((u, v) => Math.abs(u - 0.5) < 0.12), /^[|!lI1]$/, 'vertical stroke');
  assert.match(pick((u, v) => v > 0.85), /^[_.,]$/, 'floor');
  assert.match(pick((u, v) => Math.abs(v - 0.5) < 0.06), /^[-~=]$/, 'horizontal stroke');
  assert.notEqual(pick((u, v) => u + v > 1), pick((u, v) => v > u), 'mirrored diagonals differ');
});

test('shape: flat areas are shaded by the ramp, not tiled with strokes', () => {
  const art = rasterToAscii(shape(64, 64, () => true), {
    columns: 8,
    edges: 0,
    depth: 0,
    detail: 0,
    normalize: false,
    fill: 1,
  });
  // Fully opaque white is the densest tone of the standard ramp.
  assert.equal(new Set(art.text.replace(/\n/g, '')).size, 1);
  assert.equal(art.text[0], '@');
});

test('shape: fill 0 leaves an outline only', () => {
  const disc = shape(128, 128, (u, v) => (u - 0.5) ** 2 + (v - 0.5) ** 2 < 0.16);
  const art = rasterToAscii(disc, { columns: 24, fill: 0, edges: 1 });
  const middle = art.cells[Math.floor(art.rows / 2)]!;
  assert.equal(middle[12]!.char, ' ', 'interior is empty');
  assert.notEqual(art.text.trim(), '', 'the rim is drawn');
});

test('shape: charsets are honoured, and unknown characters are refused', () => {
  const disc = shape(128, 128, (u, v) => (u - 0.5) ** 2 + (v - 0.5) ** 2 < 0.16);
  const art = rasterToAscii(disc, { columns: 24, charset: 'lines', ramp: ' .:' });
  const allowed = new Set([...CHARSETS.lines, ...' .:']);
  for (const ch of art.text.replace(/\n/g, '')) assert.ok(allowed.has(ch), `unexpected ${ch}`);
  assert.throws(() => rasterToAscii(disc, { charset: 'ab█' }), /printable ASCII/);
});

test('a single flat dark color is not drawn faint', () => {
  const red = raster(Array(8).fill('RRRRRRRR'));
  const art = rasterToAscii(red, { columns: 8, charAspect: 1, mode: 'ramp', edges: 0, depth: 0 });
  // Pure red has ~21% luminance; normalization treats a one-color emoji as its shape.
  // Unprocessed, pure red sits one step up the ramp; here it gets the full fill tone.
  assert.ok(RAMPS.standard.indexOf(art.text[0]!) >= 5, `got ${art.text[0]}`);
});

// --- Sub-cell modes ----------------------------------------------------------

test('braille packs 2x4 dots per character', () => {
  const full = rasterToAscii(shape(16, 32, () => true), { columns: 1, mode: 'braille', dither: 'none', edges: 0 });
  assert.equal(full.text, '⣿');
  const left = rasterToAscii(shape(16, 32, (u) => u < 0.5), {
    columns: 1,
    mode: 'braille',
    dither: 'none',
    edges: 0,
    depth: 0,
  });
  assert.equal(left.text, '⡇');
});

test('braille lines keep every character the same width', () => {
  // A ring: rows have blank cells before and between the dots.
  const ring = shape(64, 64, (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5);
    return d < 0.45 && d > 0.3;
  });
  const art = rasterToAscii(ring, { columns: 16, mode: 'braille', edges: 0 });
  assert.equal(art.blank, '\u2800');
  // No ASCII spaces inside a line: browsers may draw braille wider than a space.
  for (const line of art.text.split('\n')) assert.ok(!line.includes(' '), JSON.stringify(line));
  assert.ok(toHtml(art).includes('\u2800'));
});

test('original colors stay readable on a light background', () => {
  // A pale yellow, bright enough to vanish on cream, dim enough to be drawn inverted.
  const pale = { width: 4, height: 4, data: new Uint8ClampedArray(64).map((_, i) => [210, 200, 90, 255][i % 4]!) };
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  };
  const dark = rasterToAscii(pale, { ...PLAIN, columns: 2, color: 'original' }).cells[0]![0]!.color!;
  const light = rasterToAscii(pale, { ...PLAIN, columns: 2, color: 'original', invert: true }).cells[0]![0]!.color!;
  assert.ok(lum(dark) > 0.7, 'unchanged on dark');
  assert.ok(lum(light) <= 0.51, `darkened on light, got ${light}`);
});

/** WCAG contrast of a hex color against white. */
function contrastOnWhite(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (L + 0.05);
}

/** Hue and saturation of a hex color, in HSL. */
function hsl(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return { h, s, l };
}

test('onLight: a yellow face reaches 4:1 contrast and turns amber, not olive', () => {
  const yellow = { width: 4, height: 4, data: new Uint8ClampedArray(64).map((_, i) => [255, 204, 77, 255][i % 4]!) };
  const color = rasterToAscii(yellow, { ...PLAIN, columns: 2, color: 'original', onLight: true }).cells[0]![0]!.color!;
  const { h, s } = hsl(color);
  assert.ok(contrastOnWhite(color) >= 3.9, `contrast ${contrastOnWhite(color).toFixed(2)} for ${color}`);
  assert.ok(h >= 30 && h <= 42, `amber hue, got ${h.toFixed(0)} for ${color}`);
  assert.ok(s >= 0.8, `stays vivid, got ${s.toFixed(2)} for ${color}`);
});

test('onLight leaves colors that already read alone', () => {
  const navy = { width: 4, height: 4, data: new Uint8ClampedArray(64).map((_, i) => [20, 40, 120, 255][i % 4]!) };
  const art = rasterToAscii(navy, { ...PLAIN, columns: 2, color: 'original', onLight: true });
  assert.equal(art.cells[0]![0]!.color, '#142878');
});

test('saturation scales how vivid original colors are', () => {
  const muted = { width: 4, height: 4, data: new Uint8ClampedArray(64).map((_, i) => [200, 120, 100, 255][i % 4]!) };
  const at = (saturation: number) =>
    hsl(rasterToAscii(muted, { ...PLAIN, columns: 2, color: 'original', saturation }).cells[0]![0]!.color!).s;
  assert.ok(at(0) < 0.01, 'grey at 0');
  assert.ok(Math.abs(at(1) - hsl('#c87864').s) < 0.02, 'unchanged at 1');
  assert.ok(at(1.5) > at(1) + 0.15, 'punchier above 1');
  assert.throws(() => rasterToAscii(muted, { saturation: -1 }), /saturation/);
});

test('quadrants pack 2x2 blocks per character', () => {
  const top = rasterToAscii(shape(16, 32, (u, v) => v < 0.5), {
    columns: 1,
    mode: 'quadrants',
    edges: 0,
    depth: 0,
  });
  assert.equal(top.text, '▀');
});

// --- Color -------------------------------------------------------------------

test('original color is alpha-weighted, so translucency does not darken it', () => {
  const src = raster(['R']);
  src.data[3] = 64; // same red, mostly transparent
  const art = rasterToAscii(src, { ...PLAIN, normalize: true, columns: 1, color: 'original', alphaThreshold: 0.1 });
  assert.equal(art.cells[0]![0]!.color, '#ff0000');
});

test('mono color applies one color to every drawn cell', () => {
  const art = rasterToAscii(raster(['99']), { ...PLAIN, columns: 2, color: { mono: '#abcdef' } });
  assert.deepEqual(art.cells[0]!.map((c) => c.color), ['#abcdef', '#abcdef']);
});

test('a fully transparent cell stays blank even with the alpha gate wide open', () => {
  const blank = { width: 2, height: 2, data: new Uint8ClampedArray(16) };
  const art = rasterToAscii(blank, { columns: 2, charAspect: 1, alphaThreshold: 0, color: 'original' });
  assert.equal(art.text, '\n');
  assert.deepEqual(art.cells[0], [{ char: ' ' }, { char: ' ' }]);
});

// --- Output formats ----------------------------------------------------------

test('html coalesces runs of one color and escapes the characters', () => {
  const art = rasterToAscii(raster(['999']), { ...PLAIN, columns: 3, color: { mono: '#fff' }, ramp: ' <' });
  assert.equal(toHtml(art), '<span style="color:#fff">&lt;&lt;&lt;</span>');
});

test('ansi opens a truecolor escape and always resets', () => {
  const art = rasterToAscii(raster(['9']), { ...PLAIN, columns: 1, color: { mono: '#ff8000' } });
  assert.equal(toAnsi(art), `${ESC}[38;2;255;128;0m@${ESC}[0m`);
});

test('ansi expands short hex, which terminals cannot parse', () => {
  const art = rasterToAscii(raster(['9']), { ...PLAIN, columns: 1, color: { mono: '#fff' } });
  assert.equal(toAnsi(art), `${ESC}[38;2;255;255;255m@${ESC}[0m`);
});

// --- Animation ---------------------------------------------------------------

const disc = shape(96, 96, (u, v) => (u - 0.5) ** 2 + (v - 0.4) ** 2 < 0.08);

test('animations produce the requested frames at a constant size', () => {
  const anim = animateRaster(disc, { columns: 24, effect: 'float', frames: 12, fps: 30 });
  assert.equal(anim.frames.length, 12);
  assert.equal(anim.fps, 30);
  for (const f of anim.frames) {
    assert.equal(f.columns, 24);
    assert.equal(f.rows, anim.rows);
  }
  assert.notEqual(anim.frames[0]!.text, anim.frames[3]!.text, 'it moves');
});

test('every effect runs, alone and combined', () => {
  for (const effect of EFFECTS) {
    const anim = animateRaster(disc, { columns: 16, effect, frames: 6 });
    assert.equal(anim.frames.length, 6, effect);
  }
  const all = animateRaster(disc, { columns: 16, effect: [...EFFECTS], frames: 4 });
  assert.throws(() => animateRaster(disc, { fps: 0 }), /fps/);
  assert.equal(all.frames.length, 4);
  assert.throws(() => animateRaster(disc, { effect: 'explode' as never }), /Unknown effect/);
});

test('animations are deterministic', () => {
  const a = animateRaster(disc, { columns: 20, effect: ['sparkle', 'glitch', 'stars'], frames: 8 });
  const b = animateRaster(disc, { columns: 20, effect: ['sparkle', 'glitch', 'stars'], frames: 8 });
  assert.deepEqual(animationToText(a), animationToText(b));
});

test('rotate turns the image counter-clockwise', () => {
  // A bar in the top half turns into a bar in the left half.
  const top = shape(64, 64, (u, v) => v < 0.4 && v > 0.1 && u > 0.2 && u < 0.8);
  const opts: AsciiOptions = { columns: 16, charAspect: 1, mode: 'quadrants', edges: 0, depth: 0 };
  const turned = rasterToAscii(top, { ...opts, rotate: 90 });
  const inkAt = (art: ReturnType<typeof rasterToAscii>, pick: (x: number, y: number) => boolean) =>
    art.cells.flatMap((row, y) => row.filter((c, x) => c.char !== ' ' && pick(x, y))).length;
  assert.ok(inkAt(turned, (x) => x < 8) > inkAt(turned, (x) => x >= 8) * 4, 'ink moved to the left');
});

test('trail draws ink behind the subject, opposite its heading', () => {
  const dot = shape(96, 96, (u, v) => (u - 0.6) ** 2 + (v - 0.4) ** 2 < 0.01);
  const opts = { columns: 24, charAspect: 1, frames: 4, fps: 24 } as const;
  const plain = animateRaster(dot, { ...opts, effect: 'shimmer' }).frames[0]!;
  const trail = animateRaster(dot, { ...opts, effect: 'trail', direction: 45 }).frames[0]!;
  const count = (a: typeof plain, pick: (x: number, y: number) => boolean) =>
    a.cells.flatMap((row, y) => row.filter((c, x) => c.char !== ' ' && pick(x, y))).length;
  // Heading up-right, so the trail lies down-left of the dot.
  const behind = (x: number, y: number) => x < 13 && y > 11;
  assert.ok(count(trail, behind) > count(plain, behind) + 3, 'trail is behind');
});

test('no motion effect ever crops the emoji, even at full intensity', () => {
  // Fills the frame like an emoji does: a 4% transparent margin all round.
  const full = shape(128, 128, (u, v) => (u - 0.5) ** 2 + (v - 0.5) ** 2 < 0.46 ** 2);
  const motion = ['float', 'bounce', 'pulse', 'spin', 'wobble', 'sway', 'wave', 'fly'] as const;
  for (const effect of [...motion.map((e) => [e]), [...motion]]) {
    for (const intensity of [1, 2]) {
      const anim = animateRaster(full, { columns: 32, effect: [...effect], intensity, frames: 16, edges: 0 });
      anim.frames.forEach((f, i) => {
        const rows = f.cells;
        const edge = [
          ...rows[0]!,
          ...rows[rows.length - 1]!,
          ...rows.map((r) => r[0]!),
          ...rows.map((r) => r[r.length - 1]!),
        ];
        assert.ok(
          edge.every((c) => c.char === ' '),
          `${effect.join('+')} at intensity ${intensity}, frame ${i} touches the border`,
        );
      });
    }
  }
});

test('slices of a loop match the full render, for parallel rendering', () => {
  const opts = { columns: 20, effect: ['wave', 'sparkle'] as const, frames: 9 };
  const full = animationToText(animateRaster(disc, { ...opts, effect: [...opts.effect] })).frames;
  const parts = [
    [0, 3],
    [3, 7],
    [7, 9],
  ].flatMap(([from, to]) => animationToText(animateRaster(disc, { ...opts, effect: [...opts.effect] }, { from: from!, to: to! })).frames);
  assert.deepEqual(parts, full);
});

test('a loop is seamless: one period on, motion returns to the start', () => {
  const a = animateRaster(disc, { columns: 20, effect: 'float', frames: 8 });
  const b = animateRaster(disc, { columns: 20, effect: 'float', frames: 16 });
  assert.equal(a.frames[0]!.text, b.frames[0]!.text);
  assert.equal(a.frames[4]!.text, b.frames[8]!.text);
});

// --- Validation and naming ---------------------------------------------------

// Every filename below was read off the Twemoji 16.0.1 asset listing, not inferred.
test('twemoji drops the variation selector unless the sequence has a ZWJ', () => {
  assert.equal(twemojiCodepoints('\u{1f440}'), '1f440');
  assert.equal(twemojiCodepoints('\u{1f6e0}️'), '1f6e0');
  assert.equal(twemojiCodepoints('⚡️'), '26a1');
  assert.equal(twemojiCodepoints('❤️'), '2764');
  // Keycap: no ZWJ, so the selector goes.
  assert.equal(twemojiCodepoints('1️⃣'), '31-20e3');
  // ZWJ sequences: the selector is part of the name and must survive.
  assert.equal(twemojiCodepoints('\u{1f3f3}️‍\u{1f308}'), '1f3f3-fe0f-200d-1f308');
  assert.equal(twemojiCodepoints('\u{1f468}‍\u{1f469}‍\u{1f467}'), '1f468-200d-1f469-200d-1f467');
});

test('invalid input is rejected loudly', () => {
  assert.throws(() => rasterToAscii(raster(['9']), { columns: 0 }), /columns/);
  assert.throws(() => rasterToAscii(raster(['9']), { mode: 'brail' as never }), /Unknown mode/);
  assert.throws(() => rasterToAscii(raster(['9']), { mode: 'ramp', dither: 'foo' as never }), /Unknown dither/);
  assert.throws(() => rasterToAscii(raster(['9']), { mode: 'ramp', ramp: 'x' }), /at least 2/);
});
