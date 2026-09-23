import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rasterToAscii, rowsForColumns } from '../dist/ascii.js';
import { RAMPS } from '../dist/ramps.js';
import { toAnsi, toHtml } from '../dist/render.js';
import { twemojiCodepoints } from '../dist/twemoji.js';
import type { Raster } from '../dist/types.js';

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

const ESC = '';

test('transparent pixels become the blank at the head of the ramp', () => {
  const art = rasterToAscii(raster(['....', '....']), { columns: 4, charAspect: 1 });
  assert.equal(art.text, '\n');
});

test('brightness selects a denser character, and invert flips that', () => {
  const src = raster(['09']);
  const opts = { columns: 2, charAspect: 1, ramp: 'standard' } as const;
  assert.equal(rasterToAscii(src, opts).cells[0]!.map((c) => c.char).join(''), ' @');
  assert.equal(
    rasterToAscii(src, { ...opts, invert: true }).cells[0]!.map((c) => c.char).join(''),
    '@ ',
  );
});

test('aspect ratio accounts for the tall character cell', () => {
  assert.equal(rowsForColumns({ width: 100, height: 100 }, 80, 0.5), 40);
  assert.equal(rowsForColumns({ width: 100, height: 50 }, 80, 0.5), 20);
});

test('cells box-average the source, so output is independent of input size', () => {
  const small = rasterToAscii(raster(['99', '99']), { columns: 1, charAspect: 1 });
  const large = rasterToAscii(raster(['9999', '9999', '9999', '9999']), {
    columns: 1,
    charAspect: 1,
  });
  assert.equal(small.text, large.text);
});

test('original color is alpha-weighted, so translucency does not darken it', () => {
  const src = raster(['R']);
  src.data[3] = 64; // same red, mostly transparent
  const art = rasterToAscii(src, {
    columns: 1,
    charAspect: 1,
    color: 'original',
    alphaThreshold: 0.1,
  });
  assert.equal(art.cells[0]![0]!.color, '#ff0000');
});

test('mono color applies one color to every drawn cell', () => {
  const art = rasterToAscii(raster(['99']), {
    columns: 2,
    charAspect: 1,
    color: { mono: '#abcdef' },
  });
  assert.deepEqual(art.cells[0]!.map((c) => c.color), ['#abcdef', '#abcdef']);
});

test('every ramp starts with a blank so silhouettes stay clean', () => {
  for (const [name, chars] of Object.entries(RAMPS)) {
    assert.equal(chars[0], ' ', `ramp ${name} must start with a space`);
  }
});

test('html coalesces runs of one color and escapes the ramp characters', () => {
  const art = rasterToAscii(raster(['999']), {
    columns: 3,
    charAspect: 1,
    color: { mono: '#fff' },
    ramp: ' <',
  });
  assert.equal(toHtml(art), '<span style="color:#fff">&lt;&lt;&lt;</span>');
});

test('ansi opens a truecolor escape and always resets', () => {
  const art = rasterToAscii(raster(['9']), {
    columns: 1,
    charAspect: 1,
    color: { mono: '#ff8000' },
  });
  assert.equal(toAnsi(art), `${ESC}[38;2;255;128;0m@${ESC}[0m`);
});

// Every filename below was read off the Twemoji 16.0.1 asset listing, not inferred.
test('twemoji drops the variation selector unless the sequence has a ZWJ', () => {
  assert.equal(twemojiCodepoints('\u{1f440}'), '1f440');
  assert.equal(twemojiCodepoints('\u{1f6e0}️'), '1f6e0');
  assert.equal(twemojiCodepoints('⚡️'), '26a1');
  assert.equal(twemojiCodepoints('❤️'), '2764');
  // Keycap: no ZWJ, so the selector goes.
  assert.equal(twemojiCodepoints('1️⃣'), '31-20e3');
  // ZWJ sequences: the selector is part of the name and must survive.
  assert.equal(twemojiCodepoints('🏳️‍🌈'), '1f3f3-fe0f-200d-1f308');
  assert.equal(twemojiCodepoints('👨‍👩‍👧'), '1f468-200d-1f469-200d-1f467');
});

test('a fully transparent cell stays blank even with the alpha gate wide open', () => {
  const blank = { width: 2, height: 2, data: new Uint8ClampedArray(16) };
  const art = rasterToAscii(blank, {
    columns: 2,
    charAspect: 1,
    alphaThreshold: 0,
    color: 'original',
  });
  assert.equal(art.text, '\n');
  assert.deepEqual(art.cells[0], [{ char: ' ' }, { char: ' ' }]);
});

test('ansi expands short hex, which terminals cannot parse', () => {
  const art = rasterToAscii(raster(['9']), {
    columns: 1,
    charAspect: 1,
    color: { mono: '#fff' },
  });
  assert.equal(toAnsi(art), `${ESC}[38;2;255;255;255m@${ESC}[0m`);
});

test('invalid input is rejected loudly', () => {
  assert.throws(() => rasterToAscii(raster(['9']), { columns: 0 }), /columns/);
  assert.throws(() => rasterToAscii(raster(['9']), { ramp: 'x' }), /at least 2/);
});
