import { GLYPH_DATA, GLYPH_GRID } from './glyphs.js';

function decode(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  // Node without a global atob (pre-16).
  return new Uint8Array((globalThis as any).Buffer.from(b64, 'base64'));
}

/** The grid glyphs are compared on. */
export const POOL_X = 2;
export const POOL_Y = 4;

/** Average a GLYPH_GRID vector down to POOL_X x POOL_Y. */
export function poolShape(v: Float32Array, out = new Float32Array(POOL_X * POOL_Y)) {
  const bx = GLYPH_GRID.x / POOL_X;
  const by = GLYPH_GRID.y / POOL_Y;
  out.fill(0);
  for (let y = 0; y < GLYPH_GRID.y; y++) {
    for (let x = 0; x < GLYPH_GRID.x; x++) {
      out[Math.floor(y / by) * POOL_X + Math.floor(x / bx)]! += v[y * GLYPH_GRID.x + x]!;
    }
  }
  for (let i = 0; i < out.length; i++) out[i]! /= bx * by;
  return out;
}

let shapes: Map<string, Float32Array> | null = null;

/** Ink coverage of each known glyph on the GLYPH_GRID, 0-1. */
export function glyphShapes(): Map<string, Float32Array> {
  if (!shapes) {
    shapes = new Map();
    for (const [ch, b64] of GLYPH_DATA) {
      const bytes = decode(b64);
      const v = new Float32Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) v[i] = bytes[i]! / 255;
      shapes.set(ch, v);
    }
  }
  return shapes;
}

/**
 * Weight of the fine (glyph-resolution) comparison against the coarse one.
 * Coarse alone matches tone and rough mass, which reads as smooth classic
 * ASCII but cannot tell `|` from `:`; fine alone resolves thin strokes but
 * over-rewards heavy letters. The blend keeps both.
 */
export const FINE_WEIGHT = 0.6;

const FINE = GLYPH_GRID.x * GLYPH_GRID.y;
const COARSE = POOL_X * POOL_Y;

/**
 * Picks the character whose ink shape best matches a cell's density pattern.
 * Results are memoized on a quantized key: neighbouring cells of an emoji are
 * often near-identical, so most lookups never reach the search.
 */
export class GlyphMatcher {
  private chars: string[] = [];
  /** Per glyph: coarse then fine features, pre-weighted for plain L2. */
  private vecs: Float32Array[] = [];
  private cache = new Map<string, string>();
  private feature = new Float32Array(COARSE + FINE);
  private pooled = new Float32Array(COARSE);
  private wc = Math.sqrt(1 / COARSE);
  private wf = Math.sqrt(FINE_WEIGHT / FINE);
  private peakC = new Float32Array(COARSE);
  private peakF = new Float32Array(FINE);

  constructor(charset: string) {
    const known = glyphShapes();
    const unique = [...new Set([...charset])];
    const missing = unique.filter((c) => !known.has(c));
    if (missing.length) {
      throw new Error(
        `Shape mode only knows printable ASCII; cannot use ${missing.map((c) => JSON.stringify(c)).join(', ')}. ` +
          `Use mode 'ramp' for other characters.`,
      );
    }
    if (!unique.includes(' ')) unique.unshift(' ');
    if (unique.length < 2) throw new Error('Charset needs at least one character besides a space');

    // Normalize each sample position by its maximum over the set, so full ink
    // in a region means "as inked as any glyph gets there". Glyphs never fill
    // their cell, and without this nothing would ever match a solid patch.
    const coarse = unique.map((c) => poolShape(known.get(c)!));
    for (const v of coarse) for (let i = 0; i < COARSE; i++) this.peakC[i] = Math.max(this.peakC[i]!, v[i]!);
    for (const c of unique) {
      const v = known.get(c)!;
      for (let i = 0; i < FINE; i++) this.peakF[i] = Math.max(this.peakF[i]!, v[i]!);
    }
    unique.forEach((c, k) => {
      this.chars.push(c);
      this.vecs.push(this.features(known.get(c)!, coarse[k]!, new Float32Array(COARSE + FINE), true));
    });
  }

  private features(fine: Float32Array, coarse: Float32Array, out: Float32Array, glyph: boolean) {
    for (let i = 0; i < COARSE; i++) {
      out[i] = (glyph ? (this.peakC[i]! > 0 ? coarse[i]! / this.peakC[i]! : 0) : coarse[i]!) * this.wc;
    }
    for (let i = 0; i < FINE; i++) {
      out[COARSE + i] = (glyph ? (this.peakF[i]! > 0 ? fine[i]! / this.peakF[i]! : 0) : fine[i]!) * this.wf;
    }
    return out;
  }

  match(fine: Float32Array): string {
    let key = '';
    for (let i = 0; i < FINE; i++) key += String.fromCharCode(65 + Math.round(fine[i]! * 12));
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;

    const cell = this.features(fine, poolShape(fine, this.pooled), this.feature, false);
    let best = 0;
    let bestD = Infinity;
    for (let k = 0; k < this.vecs.length; k++) {
      const v = this.vecs[k]!;
      let d = 0;
      for (let i = 0; i < v.length && d < bestD; i++) {
        const e = cell[i]! - v[i]!;
        d += e * e;
      }
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    const ch = this.chars[best]!;
    if (this.cache.size > 100_000) this.cache.clear();
    this.cache.set(key, ch);
    return ch;
  }
}

const matchers = new Map<string, GlyphMatcher>();
export function matcherFor(charset: string) {
  let m = matchers.get(charset);
  if (!m) {
    m = new GlyphMatcher(charset);
    matchers.set(charset, m);
  }
  return m;
}
