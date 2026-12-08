import { buildField, type Field, type Warp } from './field.js';
import { GLYPH_GRID } from './glyphs.js';
import { matcherFor } from './matcher.js';
import { resolveCharset, resolveRamp } from './ramps.js';
import type { AsciiArt, AsciiOptions, Cell, Dither, Raster, RenderMode } from './types.js';

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

const toHex = (r: number, g: number, b: number) =>
  '#' +
  [r, g, b]
    .map((c) => Math.round(clamp01(c / 255) * 255).toString(16).padStart(2, '0'))
    .join('');

/**
 * Number of character rows that keeps the source aspect ratio once the
 * non-square character cell is taken into account.
 */
export function rowsForColumns(raster: Pick<Raster, 'width' | 'height'>, columns: number, charAspect = 0.5) {
  return Math.max(1, Math.round((raster.height / raster.width) * columns * charAspect));
}

const MODES: RenderMode[] = ['shape', 'ramp', 'braille', 'quadrants'];
const DITHERS: Dither[] = ['none', 'floyd-steinberg', 'atkinson', 'ordered'];

/** Every option with its default filled in. */
export type ResolvedOptions = Required<AsciiOptions>;

export function resolveOptions(options: AsciiOptions = {}): ResolvedOptions {
  const mode = options.mode ?? 'shape';
  const resolved: ResolvedOptions = {
    columns: 64,
    charAspect: 0.5,
    mode,
    charset: 'standard',
    ramp: 'standard',
    invert: false,
    color: 'none',
    onLight: false,
    saturation: 1,
    rotate: 0,
    fill: 0.6,
    edges: 0.9,
    detail: 0.6,
    depth: 0.4,
    sharpness: 1.8,
    normalize: true,
    dither: mode === 'braille' ? 'atkinson' : 'none',
    alphaThreshold: 0.08,
    gamma: 1,
    contrast: 1,
    brightness: 0,
  };
  for (const [k, v] of Object.entries(options)) {
    if (v !== undefined) (resolved as any)[k] = v;
  }
  if (!Number.isFinite(resolved.columns) || resolved.columns < 1) {
    throw new Error('`columns` must be at least 1');
  }
  resolved.columns = Math.round(resolved.columns);
  if (!Number.isFinite(resolved.saturation) || resolved.saturation < 0) {
    throw new Error('`saturation` must be a number, 0 or more');
  }
  if (!MODES.includes(resolved.mode)) {
    throw new Error(`Unknown mode ${JSON.stringify(resolved.mode)}. Use one of: ${MODES.join(', ')}`);
  }
  if (!DITHERS.includes(resolved.dither)) {
    throw new Error(`Unknown dither ${JSON.stringify(resolved.dither)}. Use one of: ${DITHERS.join(', ')}`);
  }
  return resolved;
}

// --- Preparing: the expensive, option-light part --------------------------

const fieldCache = new WeakMap<Raster, Map<string, Field>>();

/**
 * Resample, tone-map and edge-detect a raster for a given output size. Cached
 * per raster, so changing characters, fill, edges or color is cheap.
 */
export function prepareField(raster: Raster, options: AsciiOptions = {}, warp?: Warp): Field {
  if (raster.width <= 0 || raster.height <= 0) {
    throw new Error('Raster must have a non-zero width and height');
  }
  const o = resolveOptions(options);
  const rows = rowsForColumns(raster, o.columns, o.charAspect);
  const turn = o.rotate ? rotation(o.rotate, raster.width / raster.height) : undefined;
  const composed: Warp | undefined = warp && turn ? (u, v) => turn(...warp(u, v)) : (warp ?? turn);
  // A warped field is one frame of an animation: never reused, never cached.
  if (warp) return buildField(raster, o.columns, rows, GLYPH_GRID.x, GLYPH_GRID.y, o, composed);
  const key = [o.columns, rows, o.normalize, o.detail, o.depth, o.rotate, o.gamma, o.contrast, o.brightness].join('|');
  let byKey = fieldCache.get(raster);
  if (!byKey) fieldCache.set(raster, (byKey = new Map()));
  let field = byKey.get(key);
  if (!field) {
    field = buildField(raster, o.columns, rows, GLYPH_GRID.x, GLYPH_GRID.y, o, composed);
    if (byKey.size > 8) byKey.clear();
    byKey.set(key, field);
  }
  return field;
}

/**
 * Inverse map for a counter-clockwise turn about the centre, scaled so the
 * turned image still fits (a square at 45° needs ~1.41× the room).
 */
function rotation(degrees: number, aspect: number): Warp {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const fit = Math.abs(cos) + Math.abs(sin);
  return (u, v) => {
    // Work in square units so non-square rasters turn without shearing.
    const x = (u - 0.5) * aspect * fit;
    const y = (v - 0.5) * fit;
    // Screen y points down, so counter-clockwise on screen is this matrix.
    const sx = x * cos - y * sin;
    const sy = x * sin + y * cos;
    return [sx / aspect + 0.5, sy + 0.5];
  };
}

// --- Density ---------------------------------------------------------------

/**
 * Ink per sample, 0-1: the shading (scaled by `fill`) merged with the outline
 * (scaled by `edges`). Outline always means ink, whichever way `invert` goes.
 */
export function densityOf(field: Field, o: ResolvedOptions): Float32Array {
  const n = field.w * field.h;
  const d = new Float32Array(n);
  const { alpha, tone, edge } = field;
  for (let i = 0; i < n; i++) {
    const a = alpha[i]! < o.alphaThreshold ? 0 : alpha[i]!;
    const t = o.invert ? 1 - tone[i]! : tone[i]!;
    const shade = a * o.fill * t;
    const line = o.edges * edge[i]!;
    d[i] = shade > line ? shade : line;
  }
  return d;
}

// --- Quantizing with optional error diffusion -----------------------------

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

/**
 * Snap `values` (0-1) to `levels` evenly spaced steps. Error is only diffused
 * into samples where `mask` is set, so dithering never sprinkles dots into the
 * transparent surround.
 */
export function quantize(
  values: Float32Array,
  w: number,
  h: number,
  levels: number,
  dither: Dither,
  mask?: Uint8Array,
): Uint8Array {
  const steps = levels - 1;
  const out = new Uint8Array(w * h);
  if (dither === 'none' || dither === 'ordered') {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let v = values[i]!;
        if (dither === 'ordered' && (!mask || mask[i])) v += BAYER4[(y & 3) * 4 + (x & 3)]! / steps;
        out[i] = Math.max(0, Math.min(steps, Math.round(v * steps)));
      }
    }
    return out;
  }
  const buf = Float32Array.from(values);
  const kernel: [number, number, number][] =
    dither === 'atkinson'
      ? [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]]
      : [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const v = buf[i]!;
      const q = Math.max(0, Math.min(steps, Math.round(v * steps)));
      out[i] = q;
      if (mask && !mask[i]) continue;
      const err = v - q / steps;
      for (const [dx, dy, wt] of kernel) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (mask && !mask[j]) continue;
        buf[j]! += err * wt;
      }
    }
  }
  return out;
}

/** Average `density` over blocks of `bx` x `by` samples. */
function pool(d: Float32Array, w: number, h: number, bx: number, by: number) {
  const pw = Math.floor(w / bx);
  const ph = Math.floor(h / by);
  const out = new Float32Array(pw * ph);
  const inv = 1 / (bx * by);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      let s = 0;
      for (let j = 0; j < by; j++) {
        const row = (y * by + j) * w + x * bx;
        for (let i = 0; i < bx; i++) s += d[row + i]!;
      }
      out[y * pw + x] = s * inv;
    }
  }
  return { values: out, w: pw, h: ph };
}

const QUADRANTS = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█';
/** Blank braille pattern: as wide as every other braille character. */
export const BRAILLE_BLANK = '\u2800';

/** Drop trailing blanks (spaces, or the mode's own blank). */
export function trimEnd(line: string, blank = ' '): string {
  let end = line.length;
  while (end > 0 && (line[end - 1] === ' ' || line[end - 1] === blank)) end--;
  return line.slice(0, end);
}
// Braille dot bits by (column, row) inside the 2×4 cell.
const BRAILLE_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

// --- Characters -------------------------------------------------------------

/** Below this spread of ink across a cell, the cell is treated as flat tone. */
const FLAT = 0.3;

function characters(field: Field, density: Float32Array, o: ResolvedOptions): string[] {
  const { cols, rows, gx, gy, w, h } = field;
  const out = new Array<string>(cols * rows).fill(' ');

  if (o.mode === 'shape') {
    const matcher = matcherFor(resolveCharset(o.charset));
    const ramp = [...resolveRamp(o.ramp)];
    const vec = new Float32Array(gx * gy);
    const k = Math.max(0.25, o.sharpness);
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        let max = 0;
        for (let j = 0; j < gy; j++) {
          const row = (cy * gy + j) * w + cx * gx;
          for (let i = 0; i < gx; i++) {
            const v = density[row + i]!;
            vec[j * gx + i] = v;
            if (v > max) max = v;
          }
        }
        if (max < 0.06) continue;

        // Flat cells carry tone, not structure: a tonal ramp shades them
        // evenly, where shape matching would tile them with one stroke glyph.
        let lo = 1, mean = 0;
        for (const v of vec) {
          if (v < lo) lo = v;
          mean += v;
        }
        if (max - lo < FLAT) {
          mean /= vec.length;
          out[cy * cols + cx] = ramp[Math.round(clamp01(mean) * (ramp.length - 1))]!;
          continue;
        }

        // Push each sample away from the cell's peak, so a soft gradient
        // across the cell becomes a decisive stroke.
        if (k !== 1) for (let i = 0; i < vec.length; i++) vec[i] = max * Math.pow(vec[i]! / max, k);
        out[cy * cols + cx] = matcher.match(vec);
      }
    }
    return out;
  }

  if (o.mode === 'ramp') {
    const chars = [...resolveRamp(o.ramp)];
    const p = pool(density, w, h, gx, gy);
    const q = quantize(p.values, p.w, p.h, chars.length, o.dither, mask(p.values));
    for (let i = 0; i < q.length; i++) out[i] = chars[q[i]!]!;
    return out;
  }

  // Sub-cell modes: threshold a finer grid with dithering, then pack bits.
  const [sx, sy] = o.mode === 'braille' ? [2, 4] : [2, 2];
  const p = pool(density, w, h, gx / sx, gy / sy);
  // Sub-cell ink is on/off, so stretch the shading to use the threshold well.
  const scaled = p.values.map((v) => clamp01(v / Math.max(0.5, o.fill)));
  const q = quantize(scaled, p.w, p.h, 2, o.dither, mask(scaled));
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      let bits = 0;
      for (let j = 0; j < sy; j++) {
        for (let i = 0; i < sx; i++) {
          if (!q[(cy * sy + j) * p.w + cx * sx + i]) continue;
          bits |= o.mode === 'braille' ? BRAILLE_BITS[j]![i]! : 1 << (j * 2 + i);
        }
      }
      if (bits) out[cy * cols + cx] = o.mode === 'braille' ? String.fromCharCode(0x2800 + bits) : QUADRANTS[bits]!;
    }
  }
  return out;
}

function mask(values: Float32Array) {
  const m = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++) m[i] = values[i]! > 0.02 ? 1 : 0;
  return m;
}

// --- Color ------------------------------------------------------------------

/**
 * Alpha-weighted mean color per cell. Outline cells that sit just outside the
 * silhouette have no color of their own, so they borrow their neighbours'.
 */
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** WCAG relative luminance of an sRGB color with 0-1 channels. */
const luminance = (r: number, g: number, b: number) => 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

/**
 * On a light page, luminance above SHADOW is compressed into
 * [SHADOW, LIGHT_PAGE_LUMINANCE]: the palest color lands at about 3.5:1
 * contrast against white, and every color keeps its place relative to the
 * others, so highlights, shading and inner outlines stay visible. Darker
 * colors already read and are left alone.
 */
const SHADOW = 0.06;
const LIGHT_PAGE_LUMINANCE = 0.25;
const onLightLuminance = (L: number) =>
  L <= SHADOW ? L : SHADOW + ((L - SHADOW) / (1 - SHADOW)) * (LIGHT_PAGE_LUMINANCE - SHADOW);

/**
 * Final color of a cell, in HSL:
 *
 * - `saturation` scales the emoji's own saturation (1 keeps it).
 * - `onLight`: pale colors vanish on a light page (a yellow face on white),
 *   and simply scaling them darker turns them muddy (yellow becomes olive).
 *   Instead each color's luminance is compressed (see `onLightLuminance`)
 *   by lowering its lightness, saturation is kept high, and yellows turn
 *   toward amber, the way a printed yellow looks on paper. Greys stay grey.
 */
function adjustColor(r: number, g: number, b: number, saturation: number, onLight: boolean): [number, number, number] {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  let l = (max + min) / 2;
  const d = max - min;
  let sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === R) h = ((G - B) / d + 6) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
  }
  sat = Math.min(1, sat * saturation);
  const toRgb = (light: number): [number, number, number] => {
    const c = (1 - Math.abs(2 * light - 1)) * sat;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = light - c / 2;
    const [r1, g1, b1] =
      h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [r1 + m, g1 + m, b1 + m];
  };
  const scale = (c: [number, number, number]): [number, number, number] => [c[0] * 255, c[1] * 255, c[2] * 255];
  const L = luminance(...toRgb(l));
  if (!onLight || L <= SHADOW) return scale(toRgb(l));
  const target = onLightLuminance(L);
  if (sat > 0.15) {
    sat = Math.max(sat, Math.min(1, 0.85 * saturation));
    // Yellows (40°-70°) read as olive when dark; warm them toward amber.
    if (h > 40 && h < 70) h = 36 + (h - 40) * 0.3;
  }
  // The lightness that gives the target luminance.
  let lo = 0;
  let hi = l;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (luminance(...toRgb(mid)) > target) hi = mid;
    else lo = mid;
  }
  return scale(toRgb(lo));
}

function cellColors(field: Field, saturation: number, onLight: boolean): (string | undefined)[] {
  const { cols, rows, gx, gy, w, alpha, r, g, b } = field;
  const sums = new Float32Array(cols * rows * 4);
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      let sr = 0, sg = 0, sb = 0, sa = 0;
      for (let j = 0; j < gy; j++) {
        const row = (cy * gy + j) * w + cx * gx;
        for (let i = 0; i < gx; i++) {
          const k = row + i;
          sr += r[k]!;
          sg += g[k]!;
          sb += b[k]!;
          sa += alpha[k]!;
        }
      }
      sums.set([sr, sg, sb, sa], (cy * cols + cx) * 4);
    }
  }
  const out = new Array<string | undefined>(cols * rows);
  const min = gx * gy * 0.02;
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      let sr = 0, sg = 0, sb = 0, sa = 0;
      for (let ring = 0; ring <= 2 && sa < min; ring++) {
        for (let y = cy - ring; y <= cy + ring; y++) {
          for (let x = cx - ring; x <= cx + ring; x++) {
            if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
            if (ring && Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== ring) continue;
            const k = (y * cols + x) * 4;
            sr += sums[k]!;
            sg += sums[k + 1]!;
            sb += sums[k + 2]!;
            sa += sums[k + 3]!;
          }
        }
      }
      if (sa <= 0) {
        out[cy * cols + cx] = undefined;
        continue;
      }
      const rgb: [number, number, number] = [sr / sa, sg / sa, sb / sa];
      out[cy * cols + cx] = toHex(...(onLight || saturation !== 1 ? adjustColor(...rgb, saturation, onLight) : rgb));
    }
  }
  return out;
}

// --- Assembly ---------------------------------------------------------------

/** Hook for animation effects: edit ink in place before characters are chosen. */
export type DensityModifier = (density: Float32Array, field: Field) => void;

export function renderField(field: Field, options: AsciiOptions = {}, modify?: DensityModifier): AsciiArt {
  const o = resolveOptions(options);
  const density = densityOf(field, o);
  modify?.(density, field);
  const chars = characters(field, density, o);

  const monoColor = typeof o.color === 'object' ? o.color.mono : null;
  const colors = o.color === 'original' ? cellColors(field, o.saturation, o.onLight || o.invert) : null;
  const blank = o.mode === 'braille' ? BRAILLE_BLANK : ' ';

  const cells: Cell[][] = [];
  const lines: string[] = [];
  for (let cy = 0; cy < field.rows; cy++) {
    const line: Cell[] = [];
    let text = '';
    for (let cx = 0; cx < field.cols; cx++) {
      const char = chars[cy * field.cols + cx]!;
      const cell: Cell = { char };
      if (char !== ' ') {
        if (monoColor) cell.color = monoColor;
        else if (colors) {
          const c = colors[cy * field.cols + cx];
          if (c) cell.color = c;
        }
      }
      line.push(cell);
      text += char === ' ' ? blank : char;
    }
    cells.push(line);
    lines.push(trimEnd(text, blank));
  }
  const art: AsciiArt = { columns: field.cols, rows: field.rows, cells, text: lines.join('\n') };
  if (blank !== ' ') art.blank = blank;
  return art;
}

/**
 * Convert RGBA pixels into a grid of characters.
 *
 * The raster is resampled onto a grid finer than the output, tone-mapped,
 * and edge-detected; each character is then chosen to match the ink pattern
 * of its cell (`mode: 'shape'`), its average ink (`'ramp'`), or a dot or
 * block pattern (`'braille'`, `'quadrants'`).
 */
export function rasterToAscii(raster: Raster, options: AsciiOptions = {}): AsciiArt {
  resolveOptions(options); // validate early, before any work
  return renderField(prepareField(raster, options), options);
}
