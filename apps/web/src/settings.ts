import type { AsciiOptions, ColorMode } from '@choubari/emoji-ascii';

export interface Settings {
  emoji: string;
  columns: number;
  ramp: string;
  /** `none`, `original`, or a hex color used as a single tone. */
  color: string;
  invert: boolean;
  gamma: number;
  contrast: number;
  brightness: number;
  alphaThreshold: number;
  charAspect: number;
}

export const DEFAULTS: Settings = {
  emoji: '👀',
  columns: 64,
  ramp: 'standard',
  color: 'none',
  invert: false,
  gamma: 1,
  contrast: 1,
  brightness: 0,
  alphaThreshold: 0.35,
  charAspect: 0.5,
};

export const COLUMN_RANGE = { min: 24, max: 140, step: 2 };

/** Everything below `charAspect` is a fine-tune knob, keyed by URL param. */
const PARAMS: Record<keyof Settings, string> = {
  emoji: 'e',
  columns: 'c',
  ramp: 'r',
  color: 'col',
  invert: 'inv',
  gamma: 'g',
  contrast: 'ct',
  brightness: 'b',
  alphaThreshold: 'a',
  charAspect: 'ar',
};

export function toAsciiOptions(settings: Settings): AsciiOptions {
  const color: ColorMode =
    settings.color === 'none' || settings.color === 'original'
      ? settings.color
      : { mono: settings.color };

  return {
    columns: settings.columns,
    ramp: settings.ramp,
    color,
    invert: settings.invert,
    gamma: settings.gamma,
    contrast: settings.contrast,
    brightness: settings.brightness,
    alphaThreshold: settings.alphaThreshold,
    charAspect: settings.charAspect,
  };
}

/** Serialize only what differs from the defaults, so shared links stay short. */
export function toSearchParams(settings: Settings): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(PARAMS) as (keyof Settings)[]) {
    const value = settings[key];
    if (value === DEFAULTS[key]) continue;
    params.set(PARAMS[key], typeof value === 'boolean' ? '1' : String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function fromSearchParams(search: string): Settings {
  const params = new URLSearchParams(search);
  const settings = { ...DEFAULTS };

  for (const key of Object.keys(PARAMS) as (keyof Settings)[]) {
    const raw = params.get(PARAMS[key]);
    if (raw === null) continue;

    const fallback = DEFAULTS[key];
    if (typeof fallback === 'boolean') {
      (settings[key] as boolean) = raw === '1' || raw === 'true';
    } else if (typeof fallback === 'number') {
      const value = Number(raw);
      if (Number.isFinite(value)) (settings[key] as number) = value;
    } else {
      (settings[key] as string) = raw;
    }
  }

  // A hand-edited URL must not be able to crash the renderer.
  settings.columns = Math.min(400, Math.max(1, Math.round(settings.columns)));
  settings.charAspect = Math.min(4, Math.max(0.1, settings.charAspect));
  settings.alphaThreshold = Math.min(1, Math.max(0, settings.alphaThreshold));
  return settings;
}
