import { EFFECTS, resolveOptions, type AnimationOptions, type Dither, type Effect, type RenderMode } from 'emoji-ascii';
import type { Background } from 'emoji-ascii/browser';

/** Everything the studio can change, flat, so it maps cleanly onto a URL. */
export interface Studio {
  emoji: string;
  columns: number;
  mode: RenderMode;
  charset: string;
  ramp: string;
  fill: number;
  edges: number;
  detail: number;
  depth: number;
  sharpness: number;
  rotate: number;
  dither: Dither;
  /** `none`, `original`, or a hex color used as a single tone. */
  color: string;
  /** How vivid the emoji's own colors are (`original` only). */
  saturation: number;
  effects: Effect[];
  intensity: number;
  fps: number;
  frames: number;
  direction: number;
  background: Background[];
  scale: number;
  /** Preview background. Light darkens pale emoji colors (`onLight`). */
  stage: 'dark' | 'light';
}

// The library is the single source of truth for defaults: the studio never
// restates them, so the snippets it generates stay minimal and correct.
const lib = resolveOptions({});

export const DEFAULTS: Studio = {
  emoji: '🦊',
  columns: lib.columns,
  mode: lib.mode,
  charset: lib.charset,
  ramp: lib.ramp,
  fill: lib.fill,
  edges: lib.edges,
  detail: lib.detail,
  depth: lib.depth,
  sharpness: lib.sharpness,
  rotate: lib.rotate,
  dither: 'none',
  color: 'original',
  saturation: lib.saturation,
  effects: [],
  intensity: 1,
  fps: 16,
  frames: 40,
  direction: 45,
  background: [],
  scale: 0.8,
  stage: 'dark',
};

/**
 * What a first visit shows, with no settings in the URL: a rocket flying
 * over the live Stars background. Links that carry settings (gallery, shared links) start from
 * the plain DEFAULTS instead, so they show exactly what they describe.
 */
export const FIRST_VISIT: Studio = {
  ...DEFAULTS,
  emoji: '🚀',
  columns: 76,
  effects: ['fly', 'trail'],
  background: ['stars'],
};

/** Library defaults for the studio's fields, for "only show what changed". */
export const LIBRARY_DEFAULTS: Partial<Studio> = { ...DEFAULTS, color: 'none' };

const KEYS: Record<keyof Studio, string> = {
  emoji: 'e',
  columns: 'c',
  mode: 'm',
  charset: 'cs',
  ramp: 'r',
  fill: 'f',
  edges: 'ed',
  detail: 'd',
  depth: 'dp',
  sharpness: 's',
  rotate: 'rot',
  dither: 'di',
  color: 'col',
  saturation: 'sat',
  effects: 'fx',
  intensity: 'i',
  fps: 'fps',
  frames: 'n',
  direction: 'dir',
  background: 'bg',
  scale: 'sc',
  stage: 'st',
};

const MODES: RenderMode[] = ['shape', 'ramp', 'braille', 'quadrants'];
const DITHERS: Dither[] = ['none', 'floyd-steinberg', 'atkinson', 'ordered'];
const BACKGROUNDS: Background[] = ['stars', 'waves', 'ripple'];

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Serialize only what differs from the studio defaults, so links stay short. */
export function toQuery(s: Studio): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(KEYS) as (keyof Studio)[]) {
    const value = s[key];
    const fallback = DEFAULTS[key];
    if (JSON.stringify(value) === JSON.stringify(fallback)) continue;
    params.set(KEYS[key], Array.isArray(value) ? value.join(' ') : typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
  }
  const q = params.toString();
  return q ? `?${q}` : '';
}

/** Parse a URL query defensively: a hand-edited link must never crash the page. */
export function fromQuery(search: string): Studio {
  const params = new URLSearchParams(search);
  if ([...params.keys()].length === 0) {
    return { ...FIRST_VISIT, effects: [...FIRST_VISIT.effects], background: [...FIRST_VISIT.background] };
  }
  const s: Studio = { ...DEFAULTS, effects: [...DEFAULTS.effects], background: [...DEFAULTS.background] };
  const get = (key: keyof Studio) => params.get(KEYS[key]);
  const num = (key: keyof Studio, lo: number, hi: number) => {
    const raw = get(key);
    const n = raw === null ? NaN : Number(raw);
    if (Number.isFinite(n)) (s[key] as number) = clamp(n, lo, hi);
  };

  const emoji = get('emoji');
  if (emoji) s.emoji = emoji.slice(0, 32);
  num('columns', 8, 240);
  s.columns = Math.round(s.columns);
  num('fill', 0, 1);
  num('edges', 0, 1);
  num('detail', 0, 2);
  num('depth', 0, 1);
  num('sharpness', 1, 4);
  num('saturation', 0, 2);
  num('rotate', -180, 180);
  num('intensity', 0, 2);
  num('fps', 4, 60);
  num('frames', 4, 240);
  num('direction', -180, 180);
  num('scale', 0.2, 1.2);

  const mode = get('mode') as RenderMode | null;
  if (mode && MODES.includes(mode)) s.mode = mode;
  const dither = get('dither') as Dither | null;
  if (dither && DITHERS.includes(dither)) s.dither = dither;
  const charset = get('charset');
  if (charset && /^[\x20-\x7e]{1,95}$/.test(charset)) s.charset = charset;
  const ramp = get('ramp');
  if (ramp && [...ramp].length >= 2 && [...ramp].length <= 96) s.ramp = ramp;
  const color = get('color');
  if (color === 'none' || color === 'original' || (color && /^#[0-9a-f]{6}$/i.test(color))) s.color = color;
  const fx = get('effects');
  if (fx !== null) s.effects = fx.split(' ').filter((e): e is Effect => (EFFECTS as readonly string[]).includes(e));
  const bg = get('background');
  if (bg !== null) s.background = bg.split(' ').filter((b): b is Background => BACKGROUNDS.includes(b as Background));
  if (get('stage') === 'light') s.stage = 'light';
  return s;
}

/** The library options the current state stands for. */
export function toOptions(s: Studio): AnimationOptions {
  return {
    columns: s.columns,
    mode: s.mode,
    charset: s.charset,
    ramp: s.ramp,
    fill: s.fill,
    edges: s.edges,
    detail: s.detail,
    depth: s.depth,
    sharpness: s.sharpness,
    rotate: s.rotate,
    // The art keeps its shading on either background: inverting it would
    // hollow out filled shapes. On light, the library darkens pale colors.
    onLight: s.stage === 'light',
    saturation: s.saturation,
    // Braille is pure on/off dots: without dithering it loses all shading.
    dither: s.mode === 'braille' && s.dither === 'none' ? 'atkinson' : s.dither,
    color: s.color === 'original' ? 'original' : 'none',
    effect: s.effects,
    intensity: s.intensity,
    fps: s.fps,
    frames: s.frames,
    direction: s.direction,
  };
}

export const isAnimated = (s: Studio) => s.effects.length > 0;
export const isScene = (s: Studio) => s.background.length > 0;
