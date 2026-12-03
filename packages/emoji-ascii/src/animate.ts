import { prepareField, renderField, resolveOptions, rowsForColumns, trimEnd, type DensityModifier } from './ascii.js';
import { shrinkRaster, type Field, type Warp } from './field.js';
import { toHtml } from './render.js';
import type { AsciiArt, AsciiOptions, Raster } from './types.js';

/**
 * Built-in effects. Every one is periodic over the loop, so the last frame
 * flows straight back into the first, and any of them combine.
 */
export const EFFECTS = [
  // Motion: the emoji is moved before conversion, so outlines stay crisp.
  'float',
  'bounce',
  'pulse',
  'spin',
  'wobble',
  'sway',
  'wave',
  'fly',
  // Light: ink changes, the shape stays.
  'trail',
  'shimmer',
  'scan',
  // Characters: act on the finished grid.
  'sparkle',
  'stars',
  'glitch',
  'reveal',
] as const;

export type Effect = (typeof EFFECTS)[number];

/** One line per effect, for pickers and docs. */
export const EFFECT_INFO: Record<Effect, string> = {
  float: 'Drifts gently up and down',
  bounce: 'Hops, squashing on each landing',
  pulse: 'Beats like a heart',
  spin: 'Turns around its vertical axis, like a coin',
  wobble: 'Rocks side to side from its base',
  sway: 'Ripples sideways, like heat haze or a flame',
  wave: 'Waves like a flag on a pole, with folds catching the light',
  fly: 'Cruises back and forth along `direction`',
  trail: 'Leaves a flickering exhaust trail behind it, opposite `direction`',
  shimmer: 'A highlight sweeps diagonally across',
  scan: 'A bright scanline travels down',
  sparkle: 'Glints flicker along the outline',
  stars: 'A twinkling starfield fills the empty space',
  glitch: 'Corrupted glyphs and occasional row tears',
  reveal: 'Draws itself in, holds, then dissolves',
};

export interface AnimationOptions extends AsciiOptions {
  /** One effect or several, applied together. @default 'float' */
  effect?: Effect | Effect[];
  /** Frames in one loop. More frames: smoother and longer. @default 40 */
  frames?: number;
  /** Playback rate. With the default 40 frames, a 2.5 s loop. @default 16 */
  fps?: number;
  /** Scales every effect's strength, 0-2. @default 1 */
  intensity?: number;
  /**
   * Heading for `fly` and `trail`, in degrees: 0 is right, 90 is up.
   * 45 matches emoji drawn flying up-right, like 🚀.
   * @default 45
   */
  direction?: number;
  /** Changes the random pattern of `sparkle`, `stars` and `glitch`. @default 1 */
  seed?: number;
}

export interface AsciiAnimation {
  fps: number;
  columns: number;
  rows: number;
  frames: AsciiArt[];
}

const TAU = Math.PI * 2;
const MOTION = new Set<Effect>(['float', 'bounce', 'pulse', 'spin', 'wobble', 'sway', 'wave', 'fly']);

/** Deterministic hash in [0, 1). */
function hash(x: number, y: number, z = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

// --- Motion -------------------------------------------------------------------

/**
 * The zoom that keeps every frame of a motion loop inside the frame.
 *
 * Instead of guessing a margin per effect, trace where the emoji's own pixels
 * land in every frame (on a coarse grid that also looks past the frame edge),
 * take the union, and shrink just enough for it to fit with at least one
 * empty character cell on every side.
 * One zoom for the whole loop, so the emoji never pumps in size.
 */
function fitZoom(raster: Raster, warps: Warp[], marginX: number, marginY: number): number {
  const { width: W, height: H, data } = raster;
  const solid = (u: number, v: number) => {
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
    return data[(Math.floor(v * H) * W + Math.floor(u * W)) * 4 + 3]! > 24;
  };
  // Sample an area twice the frame's size, centred on it.
  const N = 96;
  let reachX = 0;
  let reachY = 0;
  for (const warp of warps) {
    for (let j = 0; j < N; j++) {
      const v = -0.5 + (2 * (j + 0.5)) / N;
      for (let i = 0; i < N; i++) {
        const u = -0.5 + (2 * (i + 0.5)) / N;
        const [su, sv] = warp(u, v);
        if (!solid(su, sv)) continue;
        const dx = Math.abs(u - 0.5) + 1 / N;
        const dy = Math.abs(v - 0.5) + 1 / N;
        if (dx > reachX) reachX = dx;
        if (dy > reachY) reachY = dy;
      }
    }
  }
  return Math.max(1, reachX / (0.5 - marginX), reachY / (0.5 - marginY));
}

/** The motion effects combined into one warp for phase `t`. */
function motionWarp(effects: Set<Effect>, t: number, k: number, direction: number, zoom = 1): Warp {
  let dx = 0;
  let dy = 0;
  let sx = 1;
  let sy = 1;
  let angle = 0;
  if (effects.has('float')) dy += 0.035 * k * Math.sin(TAU * t);
  if (effects.has('bounce')) {
    const h = Math.abs(Math.sin(Math.PI * t));
    dy += 0.08 * k * h;
    // Squash in the last few percent before and after touching down.
    const squash = Math.pow(1 - h, 6) * 0.12 * k;
    sx *= 1 + squash;
    sy *= 1 - squash;
  }
  if (effects.has('pulse')) {
    const beat = (c: number) => Math.exp(-Math.pow(((t - c + 1) % 1) / 0.06, 2));
    const s = 1 + 0.07 * k * (beat(0.1) + 0.6 * beat(0.28));
    sx *= s;
    sy *= s;
  }
  if (effects.has('spin')) {
    const c = Math.cos(TAU * t);
    // Never quite edge-on, where the image would vanish into one column.
    sx *= Math.sign(c || 1) * Math.max(0.06, Math.abs(c));
  }
  if (effects.has('wobble')) angle += 0.14 * k * Math.sin(TAU * t);
  if (effects.has('fly')) {
    const rad = (direction * Math.PI) / 180;
    // Surge forward and ease back, with a slight bob across the heading.
    const s = 0.07 * k * Math.sin(TAU * t);
    const bob = 0.012 * k * Math.sin(TAU * 2 * t);
    dx -= s * Math.cos(rad) - bob * Math.sin(rad);
    dy += s * Math.sin(rad) + bob * Math.cos(rad);
  }
  const sway = effects.has('sway');
  const wave = effects.has('wave');
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);

  return (u, v) => {
    // To centred coordinates; undo zoom and travel.
    let x = (u - 0.5) * zoom + dx;
    let y = (v - 0.5) * zoom + dy;
    // Rock around the bottom centre.
    if (angle) {
      const py = y - 0.45;
      const rx = x * cos - py * sin;
      const ry = x * sin + py * cos;
      x = rx;
      y = ry + 0.45;
    }
    // Squash and stretch about the base, so bounces land on the ground.
    x /= sx;
    y = (y - 0.45) / sy + 0.45;
    if (sway) x += 0.035 * k * Math.sin(TAU * (v * 1.2 - t)) * (0.4 + v);
    if (wave) {
      // Folds travel away from the hoist (left) edge, which stays put.
      const along = Math.max(0, x + 0.5);
      const phase = TAU * (along * 1.3 - t);
      const reach = Math.min(1, along * 1.6);
      y -= 0.045 * k * Math.sin(phase) * reach;
      // Fabric bunches slightly where it folds.
      x -= 0.012 * k * Math.cos(phase) * along;
    }
    return [x + 0.5, y + 0.5];
  };
}

// --- Light --------------------------------------------------------------------

function lightModifier(
  effects: Set<Effect>,
  t: number,
  k: number,
  direction: number,
  zoom: number,
): DensityModifier | undefined {
  const shimmer = effects.has('shimmer');
  const scan = effects.has('scan');
  const wave = effects.has('wave');
  const trail = effects.has('trail');
  if (!shimmer && !scan && !wave && !trail) return undefined;

  return (density, field) => {
    const { w, h, alpha } = field;
    if (shimmer || scan || wave) {
      // Sweeps start and end off-image, so the loop has a rest between them.
      const band = -0.4 + 1.8 * t;
      const line = -0.1 + 1.2 * t;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const a = alpha[i]!;
          if (a < 0.05) continue;
          let add = 0;
          if (shimmer) {
            const d = (x / w + v) / 2 - band;
            add += 0.55 * k * Math.exp(-(d * d) / 0.004);
          }
          if (scan) {
            const d = v - line;
            add += 0.6 * k * Math.exp(-(d * d) / 0.0006) - 0.08 * k;
          }
          if (wave) {
            // Folds facing the light brighten; folds turned away darken.
            const along = Math.max(0, (x / w - 0.5) * zoom + 0.5);
            add += 0.28 * k * Math.cos(TAU * (along * 1.3 - t)) * Math.min(1, along * 1.6);
          }
          density[i] = Math.max(0, Math.min(1, density[i]! + add * a));
        }
      }
    }
    if (trail) addTrail(density, field, t, k, direction);
  };
}

/**
 * Smear the subject backwards along its heading: each empty sample behind it
 * takes the fading, flickering ink of the subject further ahead.
 *
 * One sweep, ordered so a sample's upstream neighbour is always done first:
 * each sample keeps the best source seen so far and its distance, which makes
 * the whole trail linear in the number of samples.
 */
function addTrail(density: Float32Array, field: Field, t: number, k: number, direction: number) {
  const { w, h, alpha } = field;
  const rad = (direction * Math.PI) / 180;
  // Integer step toward the subject (y grows downward), at least one sample.
  let sx = Math.round(Math.cos(rad) * 1.5);
  let sy = Math.round(-Math.sin(rad) * 1.5);
  if (!sx && !sy) sx = 1;
  const stepLen = Math.hypot(sx, sy);
  const maxSteps = Math.max(4, Math.round((Math.min(w, h) * 0.32 * Math.min(k, 2)) / stepLen));

  const n = w * h;
  const srcInk = new Float32Array(n);
  for (let i = 0; i < n; i++) srcInk[i] = density[i]! * alpha[i]!;
  // Best upstream source for each sample: its ink and how many steps away.
  const bestInk = new Float32Array(n);
  const bestDist = new Uint16Array(n);

  const fade = (d: number) => (d > maxSteps ? 0 : Math.pow(1 - d / (maxSteps + 1), 1.4));
  // Visit samples so that (x + sx, y + sy) is always visited first.
  const ys = sy > 0 ? { from: h - 1, to: -1, by: -1 } : { from: 0, to: h, by: 1 };
  const xs = sx > 0 ? { from: w - 1, to: -1, by: -1 } : { from: 0, to: w, by: 1 };
  for (let y = ys.from; y !== ys.to; y += ys.by) {
    for (let x = xs.from; x !== xs.to; x += xs.by) {
      const i = y * w + x;
      const ux = x + sx;
      const uy = y + sy;
      if (ux < 0 || uy < 0 || ux >= w || uy >= h) continue;
      const j = uy * w + ux;
      // Either the upstream sample itself, or what it inherited, one step on.
      let ink = srcInk[j]!;
      let dist = 1;
      if (bestDist[j]! && bestInk[j]! * fade(bestDist[j]! + 1) > ink * fade(1)) {
        ink = bestInk[j]!;
        dist = bestDist[j]! + 1;
      }
      if (dist > maxSteps || ink <= 0) continue;
      bestInk[i] = ink;
      bestDist[i] = dist;
    }
  }

  for (let i = 0; i < n; i++) {
    const d = bestDist[i]!;
    if (!d || alpha[i]! > 0.5) continue;
    const x = i % w;
    const y = (i / w) | 0;
    // Flicker runs down the trail; whole multiples of t keep it looping.
    const flick = 0.55 + 0.45 * Math.sin(TAU * 3 * t - d * stepLen * 0.6 + hash(x >> 2, y >> 2) * 2);
    const ink = bestInk[i]! * fade(d) * flick * (1 - alpha[i]!);
    if (ink > density[i]!) density[i] = ink;
  }
}

// --- Characters ---------------------------------------------------------------

const GLITCH_GLYPHS = '#%&@$/\\|<>{}[]01';

function cellEffects(
  art: AsciiArt,
  effects: Set<Effect>,
  frame: number,
  count: number,
  k: number,
  seed: number,
): AsciiArt {
  const t = frame / count;
  const { rows, columns } = art;
  let cells = art.cells.map((row) => row.map((c) => ({ ...c })));
  const blank = (x: number, y: number) =>
    x < 0 || y < 0 || x >= columns || y >= rows || art.cells[y]![x]!.char === ' ';

  if (effects.has('reveal')) {
    // 0-45% draw in top to bottom, 45-80% hold, 80-100% dissolve.
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const cell = cells[y]![x]!;
        if (cell.char === ' ') continue;
        const jitter = hash(x, y, seed) * 0.12;
        const front = (y / rows) * 0.88 + jitter;
        const shown = t < 0.45 ? t / 0.45 > front : t < 0.8 || hash(x, y, seed + 9) > (t - 0.8) / 0.2;
        if (!shown) cell.char = ' ';
        else if (t < 0.45 && t / 0.45 - front < 0.06) cell.char = '#';
      }
    }
  }

  if (effects.has('sparkle')) {
    const glints = ['.', '+', '*', '+', '.'];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const outline = !blank(x, y) && (blank(x - 1, y) || blank(x + 1, y) || blank(x, y - 1) || blank(x, y + 1));
        const halo = blank(x, y) && !(blank(x - 1, y) && blank(x + 1, y) && blank(x, y - 1) && blank(x, y + 1));
        if (!outline && !halo) continue;
        if (hash(x, y, seed) > 0.12 * k) continue;
        // Each glint lives for a fifth of the loop at its own phase.
        const life = (t + hash(y, x, seed + 3)) % 1;
        if (life > 0.2) continue;
        cells[y]![x]!.char = glints[Math.floor((life / 0.2) * glints.length)]!;
        if (halo) cells[y]![x]!.color ??= art.cells[y]?.[x + 1]?.color ?? art.cells[y]?.[x - 1]?.color;
      }
    }
  }

  if (effects.has('stars')) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        if (!blank(x, y)) continue;
        const h = hash(x, y, seed + 5);
        if (h > 0.035 * k) continue;
        const tw = 0.5 + 0.5 * Math.sin(TAU * (t * (1 + (Math.floor(h * 100) % 2)) + h * 7));
        cells[y]![x]!.char = tw > 0.85 ? '*' : tw > 0.35 ? '.' : ' ';
      }
    }
  }

  if (effects.has('glitch')) {
    // A low hum of corrupted glyphs every frame, and a tear every so often.
    const burst = hash(frame, seed, 1) < 0.2 * k;
    cells = cells.map((row, y) => {
      let out = row;
      if (burst && hash(y, frame, seed) < 0.25) {
        const shift = Math.round((hash(frame, y, seed) - 0.5) * 8 * k);
        out = row.map((_, x) => row[(x - shift + columns * 8) % columns]!);
      }
      const rate = burst ? 0.15 : 0.012 * k;
      return out.map((c, x) =>
        c.char !== ' ' && hash(x, y, frame + seed) < rate
          ? { ...c, char: GLITCH_GLYPHS[Math.floor(hash(y, x, frame) * GLITCH_GLYPHS.length)]! }
          : c,
      );
    });
  }

  const empty = art.blank ?? ' ';
  const out: AsciiArt = {
    columns,
    rows,
    cells,
    text: cells.map((row) => trimEnd(row.map((c) => (c.char === ' ' ? empty : c.char)).join(''), empty)).join('\n'),
  };
  if (art.blank) out.blank = art.blank;
  return out;
}

// --- Assembly -----------------------------------------------------------------

/** Parse and validate an effect list. */
export function resolveEffects(effect: AnimationOptions['effect'] = 'float'): Set<Effect> {
  const list = Array.isArray(effect) ? effect : [effect];
  for (const e of list) {
    if (!(EFFECTS as readonly string[]).includes(e)) {
      throw new Error(`Unknown effect ${JSON.stringify(e)}. Known effects: ${EFFECTS.join(', ')}`);
    }
  }
  return new Set(list);
}

/**
 * Render a looping animation from one emoji's pixels. All frames are computed
 * up front, so playback is just swapping strings. Most code wants
 * `emojiToAnimation`, which loads the emoji first.
 */
export function animateRaster(
  raster: Raster,
  options: AnimationOptions = {},
  /**
   * Render only frames `from` (inclusive) to `to` (exclusive) of the loop.
   * Frames are identical to a full render's, so slices rendered in parallel
   * (one per worker) can be concatenated.
   */
  range?: { from: number; to: number },
): AsciiAnimation {
  const { effect = 'float', frames = 40, fps = 16, intensity = 1, direction = 45, seed = 1, ...ascii } = options;
  resolveOptions(ascii);
  if (!(fps > 0)) throw new Error('`fps` must be positive');
  const effects = resolveEffects(effect);
  const count = Math.max(1, Math.min(600, Math.round(frames)));
  const k = Math.max(0, Math.min(3, intensity));
  const moves = [...effects].some((e) => MOTION.has(e));

  // Without motion every frame shares one field; with it, each has its own,
  // warped from a copy shrunk to one source pixel per sample.
  const still = moves ? null : prepareField(raster, ascii);
  const source = moves ? shrinkRaster(raster, resolveOptions(ascii).columns * 4) : raster;
  const phases = Array.from({ length: count }, (_, f) => f / count);
  // Measure first, then render every frame at the zoom that fits them all.
  const o = resolveOptions(ascii);
  const rows = rowsForColumns(raster, o.columns, o.charAspect);
  const zoom = moves
    ? fitZoom(source, phases.map((t) => motionWarp(effects, t, k, direction)), 1.25 / o.columns, 1.25 / rows)
    : 1;
  const out: AsciiArt[] = [];
  const from = Math.max(0, Math.min(count, Math.floor(range?.from ?? 0)));
  const to = Math.max(from, Math.min(count, Math.ceil(range?.to ?? count)));
  for (let f = from; f < to; f++) {
    const t = phases[f]!;
    const field = still ?? prepareField(source, ascii, motionWarp(effects, t, k, direction, zoom));
    const light = lightModifier(effects, t, k, direction, zoom);
    out.push(cellEffects(renderField(field, ascii, light), effects, f, count, k, seed));
  }
  const size = out[0] ?? renderField(still ?? prepareField(source, ascii, motionWarp(effects, 0, k, direction, zoom)), ascii);
  return { fps, columns: size.columns, rows: size.rows, frames: out };
}

/**
 * The compact, JSON-friendly form of an animation: one string per frame.
 * `html: true` means the frames are colored HTML rather than plain text.
 */
export interface AnimationText {
  fps: number;
  frames: string[];
  html?: boolean;
  /** The grid size, so players can size the text before drawing. */
  columns?: number;
  rows?: number;
}

/**
 * Serialize an animation for shipping to a page: plain text by default, or
 * colored HTML (runs of one color coalesced into one span) with `html: true`.
 */
export function animationToText(anim: AsciiAnimation, options: { html?: boolean } = {}): AnimationText {
  const size = { columns: anim.columns, rows: anim.rows };
  if (options.html) return { fps: anim.fps, ...size, html: true, frames: anim.frames.map(toHtml) };
  return { fps: anim.fps, ...size, frames: anim.frames.map((f) => f.text) };
}
