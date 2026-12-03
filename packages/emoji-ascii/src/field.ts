import type { Raster } from './types.js';

/**
 * The source image resampled onto a grid of sub-cells: `gx` x `gy` samples per
 * output character. Everything the glyph pass needs is precomputed here, so
 * re-rendering with different characters, fill or edge weight is cheap.
 */
export interface Field {
  cols: number;
  rows: number;
  gx: number;
  gy: number;
  /** Sample grid size: `cols * gx` by `rows * gy`. */
  w: number;
  h: number;
  /** Coverage, 0-1. */
  alpha: Float32Array;
  /** Brightness after tone mapping, 0-1. Meaningless where alpha is 0. */
  tone: Float32Array;
  /** Normalized edge strength, 0-1. Covers silhouette and color boundaries. */
  edge: Float32Array;
  /** Premultiplied color, 0-255. */
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

export interface FieldOptions {
  normalize: boolean;
  detail: number;
  depth: number;
  gamma: number;
  contrast: number;
  brightness: number;
}

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/**
 * Area-correct resampling. Each target sample averages a small stratified set
 * of bilinear taps across its footprint, so it neither aliases when shrinking
 * a large raster nor turns blocky when stretching a small one.
 */
/** Maps an output point to where it samples the source, both in 0-1 units. */
export type Warp = (u: number, v: number) => [number, number];

function resample(src: Raster, w: number, h: number, warp?: Warp) {
  const { width: W, height: H, data } = src;
  const n = w * h;
  const r = new Float32Array(n);
  const g = new Float32Array(n);
  const b = new Float32Array(n);
  const a = new Float32Array(n);
  // Taps per target sample: enough to cover the footprint when shrinking.
  const sx = W / w;
  const sy = H / h;
  const kx = Math.min(4, Math.max(1, Math.ceil(sx)));
  const ky = Math.min(4, Math.max(1, Math.ceil(sy)));
  const inv = 1 / (kx * ky);

  // Premultiplied bilinear tap. A point outside the raster is transparent
  // (what a warp reveals); inside, neighbours clamp to the edge, so a tiny
  // raster is not eroded by blending with the void around it.
  const tap = (x: number, y: number, out: Float32Array) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    x -= 0.5;
    y -= 0.5;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    for (let j = 0; j < 2; j++) {
      const yy = Math.min(H - 1, Math.max(0, y0 + j));
      const wy = j ? fy : 1 - fy;
      for (let i = 0; i < 2; i++) {
        const xx = Math.min(W - 1, Math.max(0, x0 + i));
        const wgt = wy * (i ? fx : 1 - fx);
        if (wgt === 0) continue;
        const p = (yy * W + xx) * 4;
        const pa = (data[p + 3]! / 255) * wgt;
        out[0]! += data[p]! * pa;
        out[1]! += data[p + 1]! * pa;
        out[2]! += data[p + 2]! * pa;
        out[3]! += pa;
      }
    }
  };

  const acc = new Float32Array(4);
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      acc.fill(0);
      for (let j = 0; j < ky; j++) {
        const v = (ty + (j + 0.5) / ky) / h;
        for (let i = 0; i < kx; i++) {
          const u = (tx + (i + 0.5) / kx) / w;
          if (warp) {
            const [su, sv] = warp(u, v);
            tap(su * W, sv * H, acc);
          } else tap(u * W, v * H, acc);
        }
      }
      const k = ty * w + tx;
      r[k] = acc[0]! * inv;
      g[k] = acc[1]! * inv;
      b[k] = acc[2]! * inv;
      a[k] = acc[3]! * inv;
    }
  }
  return { r, g, b, a };
}

/** Separable box blur, radius in samples. */
function boxBlur(src: Float32Array, w: number, h: number, radius: number) {
  if (radius < 1) return src.slice();
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const span = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    const row = y * w;
    for (let x = -radius; x <= radius; x++) sum += src[row + Math.min(w - 1, Math.max(0, x))]!;
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / span;
      sum += src[row + Math.min(w - 1, x + radius + 1)]! - src[row + Math.max(0, x - radius)]!;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]!;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / span;
      sum += tmp[Math.min(h - 1, y + radius + 1) * w + x]! - tmp[Math.max(0, y - radius) * w + x]!;
    }
  }
  return out;
}

/** Alpha-weighted percentile of `values`, ignoring transparent samples. */
function percentile(values: Float32Array, weights: Float32Array, q: number) {
  const bins = new Float64Array(256);
  let total = 0;
  for (let i = 0; i < values.length; i++) {
    const wt = weights[i]!;
    if (wt <= 0.05) continue;
    bins[Math.min(255, Math.max(0, Math.round(values[i]! * 255)))]! += wt;
    total += wt;
  }
  if (total === 0) return null;
  let run = 0;
  for (let i = 0; i < 256; i++) {
    run += bins[i]!;
    if (run >= total * q) return i / 255;
  }
  return 1;
}

export function buildField(
  raster: Raster,
  cols: number,
  rows: number,
  gx: number,
  gy: number,
  opts: FieldOptions,
  warp?: Warp,
): Field {
  const w = cols * gx;
  const h = rows * gy;
  const n = w * h;
  const { r, g, b, a } = resample(raster, w, h, warp);

  // Luminance of the un-premultiplied color.
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const al = a[i]!;
    lum[i] = al > 1e-4 ? (0.2126 * r[i]! + 0.7152 * g[i]! + 0.0722 * b[i]!) / (255 * al) : 0;
  }

  // Emoji are drawn in a handful of flat colors, often all bright. Stretching
  // the opaque pixels' own range onto 0-1 is what stops a yellow face from
  // collapsing into a single character.
  if (opts.normalize) {
    const lo = percentile(lum, a, 0.02);
    const hi = percentile(lum, a, 0.98);
    if (lo !== null && hi !== null) {
      if (hi - lo > 0.04) {
        const span = hi - lo;
        for (let i = 0; i < n; i++) lum[i] = clamp01((lum[i]! - lo) / span);
      } else {
        // One flat color (a red heart): there is no range to stretch, and its
        // absolute brightness would draw it faint. The shape is the subject,
        // so give it a strong uniform tone and let depth and edges model it.
        for (let i = 0; i < n; i++) lum[i] = 0.9;
      }
    }
  }

  // Local contrast (unsharp mask), alpha-aware so the transparent surround
  // does not darken the rim.
  if (opts.detail !== 0) {
    const radius = Math.max(1, Math.round(gx * 1.5));
    const la = new Float32Array(n);
    for (let i = 0; i < n; i++) la[i] = lum[i]! * a[i]!;
    const bl = boxBlur(la, w, h, radius);
    const ba = boxBlur(a, w, h, radius);
    for (let i = 0; i < n; i++) {
      if (a[i]! < 1e-4) continue;
      const mean = ba[i]! > 1e-4 ? bl[i]! / ba[i]! : lum[i]!;
      lum[i] = clamp01(lum[i]! + opts.detail * (lum[i]! - mean));
    }
  }

  if (opts.depth > 0) relief(lum, a, w, h, gx, opts.depth);

  const { gamma, contrast, brightness } = opts;
  if (gamma !== 1 || contrast !== 1 || brightness !== 0) {
    for (let i = 0; i < n; i++) {
      let v = lum[i]!;
      if (contrast !== 1) v = (v - 0.5) * contrast + 0.5;
      v = clamp01(v + brightness);
      if (gamma !== 1) v = Math.pow(v, gamma);
      lum[i] = v;
    }
  }

  return { cols, rows, gx, gy, w, h, alpha: a, tone: lum, edge: edges(r, g, b, a, w, h), r, g, b };
}

/**
 * Shade `lum` as a lit surface whose height is the blurred silhouette: the
 * middle bulges toward the viewer, rims fall away, light comes from top left.
 */
function relief(lum: Float32Array, a: Float32Array, w: number, h: number, gx: number, depth: number) {
  const radius = Math.max(2, Math.round(Math.min(w, h) / 14));
  const height = boxBlur(boxBlur(a, w, h, radius), w, h, radius);
  const L = [-0.55, -0.6, 0.58];
  const strength = (radius * 2.2) / gx;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (a[i]! < 1e-4) continue;
      const dx = (height[y * w + Math.min(w - 1, x + 1)]! - height[y * w + Math.max(0, x - 1)]!) * strength;
      const dy = (height[Math.min(h - 1, y + 1) * w + x]! - height[Math.max(0, y - 1) * w + x]!) * strength;
      const len = Math.hypot(dx, dy, 1);
      const shade = clamp01((-dx * L[0]! - dy * L[1]! + L[2]!) / len);
      lum[i] = clamp01(lum[i]! * (1 - depth + depth * (0.25 + 1.05 * shade)));
    }
  }
}

/** Sobel gradient magnitude, summed over channels. */
function sobel(channels: Float32Array[], w: number, h: number) {
  const mag = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const up = Math.max(0, y - 1) * w;
    const mid = y * w;
    const down = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - 1);
      const r = Math.min(w - 1, x + 1);
      let m = 0;
      for (const c of channels) {
        const tl = c[up + l]!, tc = c[up + x]!, tr = c[up + r]!;
        const ml = c[mid + l]!, mr = c[mid + r]!;
        const bl = c[down + l]!, bc = c[down + x]!, br = c[down + r]!;
        const gxv = tr + 2 * mr + br - tl - 2 * ml - bl;
        const gyv = bl + 2 * bc + br - tl - 2 * tc - tr;
        m += gxv * gxv + gyv * gyv;
      }
      mag[mid + x] = Math.sqrt(m);
    }
  }
  return mag;
}

const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

/**
 * Edge strength, 0-1, from two sources normalized separately:
 *
 * - the silhouette (alpha), on an absolute scale — a hard cut-out is always
 *   a full-strength edge;
 * - boundaries inside the shape, on luminance plus two opponent-color
 *   channels, scaled against this emoji's own strong interior edges. Red on
 *   green of equal brightness (a flag's star) still registers, and a small
 *   feature is not drowned out by the much stronger silhouette.
 */
function edges(r: Float32Array, g: Float32Array, b: Float32Array, a: Float32Array, w: number, h: number) {
  const n = w * h;
  const lum = new Float32Array(n);
  const rg = new Float32Array(n);
  const by = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const al = a[i]!;
    if (al < 1e-3) continue;
    // Un-premultiplied: interior edges should not depend on coverage.
    const rr = r[i]! / (255 * al);
    const gg = g[i]! / (255 * al);
    const bb = b[i]! / (255 * al);
    lum[i] = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
    rg[i] = (rr - gg) * 0.6;
    by[i] = (bb - (rr + gg) / 2) * 0.6;
  }

  const outer = sobel([a], w, h);
  const inner = sobel([lum, rg, by], w, h);

  // Interior edges only count where the whole 3x3 neighbourhood is mostly
  // opaque; at the rim, the un-premultiplied color is meaningless.
  const rowMin = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const l = a[row + Math.max(0, x - 1)]!;
      const c = a[row + x]!;
      const r = a[row + Math.min(w - 1, x + 1)]!;
      rowMin[row + x] = l < c ? (l < r ? l : r) : c < r ? c : r;
    }
  }
  const opaque = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const up = Math.max(0, y - 1) * w;
    const mid = y * w;
    const down = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const u = rowMin[up + x]!;
      const c = rowMin[mid + x]!;
      const d = rowMin[down + x]!;
      opaque[mid + x] = u < c ? (u < d ? u : d) : c < d ? c : d;
    }
  }
  for (let i = 0; i < n; i++) inner[i] = inner[i]! * smooth((opaque[i]! - 0.3) / 0.5);

  // A strong interior edge is a typical one among the clearly visible ones,
  // but never so small that faint gradients and noise get promoted to lines.
  const mask = new Float32Array(n);
  for (let i = 0; i < n; i++) mask[i] = inner[i]! > 0.08 ? 1 : 0;
  let max = 0;
  for (let i = 0; i < n; i++) if (inner[i]! > max) max = inner[i]!;
  const ref = Math.max(0.35, max > 0 ? (percentile(inner.map((v) => v / max), mask, 0.85) ?? 1) * max : 1);

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const sil = smooth((outer[i]! - 0.4) / 1.6);
    const feat = smooth((inner[i]! - ref * 0.2) / (ref * 0.6));
    out[i] = sil > feat ? sil : feat;
  }
  return out;
}

/**
 * Area-average `src` down so its long edge is at most `max` pixels. Used
 * before animating: each frame then needs one bilinear tap per sample instead
 * of several, which is most of the cost of a motion frame.
 */
export function shrinkRaster(src: Raster, max: number): Raster {
  const scale = max / Math.max(src.width, src.height);
  if (scale >= 1) return src;
  const width = Math.max(1, Math.round(src.width * scale));
  const height = Math.max(1, Math.round(src.height * scale));
  const { r, g, b, a } = resample(src, width, height);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const al = a[i]!;
    if (al <= 0) continue;
    data[i * 4] = r[i]! / al;
    data[i * 4 + 1] = g[i]! / al;
    data[i * 4 + 2] = b[i]! / al;
    data[i * 4 + 3] = al * 255;
  }
  return { width, height, data };
}
