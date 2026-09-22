/**
 * Character ramps, each ordered from lightest (a blank) to densest.
 * Index 0 must always be a space so transparent pixels disappear.
 */
export const RAMPS = {
  /** Unicode block elements — the smoothest gradient, best for solid shapes. */
  blocks: ' ░▒▓█',
  /** The classic 10-step ASCII ramp. Safe everywhere. */
  standard: ' .:-=+*#%@',
  /** 70 steps of ASCII for maximum tonal range at high column counts. */
  detailed:
    ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$',
  /** Four steps — reads as a poster/stencil. */
  minimal: ' .+#',
  /** On or off. Pure silhouette. */
  binary: ' #',
  /** Braille-ish dots, light but legible at small sizes. */
  dots: ' ·•●',
} as const;

export type RampName = keyof typeof RAMPS;

export function resolveRamp(ramp: string = 'standard'): string {
  const named = (RAMPS as Record<string, string | undefined>)[ramp];
  const chars = named ?? ramp;
  if (chars.length < 2) {
    throw new Error(`Ramp must have at least 2 characters, got ${JSON.stringify(chars)}`);
  }
  return chars;
}
