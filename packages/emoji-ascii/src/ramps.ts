/**
 * Character ramps for `mode: 'ramp'`, each ordered from lightest (a blank) to
 * densest. Index 0 must always be a space so transparent pixels disappear.
 */
export const RAMPS = {
  /** Unicode block elements — the smoothest gradient, best for solid shapes. */
  blocks: ' ░▒▓█',
  /** The classic 10-step ASCII ramp. Safe everywhere. */
  standard: ' .:-=+*#%@',
  /** 70 steps of ASCII for maximum tonal range at high column counts. */
  detailed:
    ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$',
  /** Soft and rounded — the look of the choubari.com hero. */
  soft: ' .:-=+oxX*%#@',
  /** Four steps — reads as a poster/stencil. */
  minimal: ' .+#',
  /** On or off. Pure silhouette. */
  binary: ' #',
  /** Dots, light but legible at small sizes. */
  dots: ' ·•●',
} as const;

export type RampName = keyof typeof RAMPS;

export function resolveRamp(ramp: string = 'standard'): string {
  const named = (RAMPS as Record<string, string | undefined>)[ramp];
  const chars = [...(named ?? ramp)];
  if (chars.length < 2) {
    throw new Error(`Ramp must have at least 2 characters, got ${JSON.stringify(named ?? ramp)}`);
  }
  return named ?? ramp;
}

/**
 * Character sets for `mode: 'shape'`, where order does not matter: each cell
 * gets whichever character's shape is closest. Only printable ASCII is
 * supported, because those are the shapes the engine has measured.
 */
export const CHARSETS = {
  /** Every printable ASCII character. Most detail, busiest texture. */
  full: Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join(''),
  /** Punctuation and line-drawing strokes — clean contours, no letters. */
  symbols: ' .,:;\'"`^-_=+~*<>()[]{}/\\|!?#%&@$',
  /** Contours only: strokes and dots, the classic hand-drawn ASCII look. */
  lines: ' .,\'`-_~:;|/\\()<>[]^=+*',
  /** Letters and digits only. */
  alnum: ' abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
  /** Curated default: strokes for edges plus a dense tail for fills. */
  standard: ' .,:;\'"`^-_~=+*<>()[]{}/\\|!?ilI1tfjrxnvczoOXY0QLCJUmwqpdbkhaW#%&8B@$',
} as const;

export type CharsetName = keyof typeof CHARSETS;

export function resolveCharset(charset: string = 'standard'): string {
  return (CHARSETS as Record<string, string | undefined>)[charset] ?? charset;
}
