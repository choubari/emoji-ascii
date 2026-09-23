/** Raw RGBA pixels, the single input format every rasterizer produces. */
export interface Raster {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, row-major — same layout as `ImageData.data`. */
  data: Uint8ClampedArray | Uint8Array;
}

/** A named character ramp, or a custom string ordered from lightest to densest. */
export type Ramp = keyof typeof import('./ramps.js').RAMPS | (string & {});

export type ColorMode =
  /** Plain characters, no color information. */
  | 'none'
  /** Every cell carries the averaged color of the source pixels. */
  | 'original'
  /** Every cell carries the same color. */
  | { mono: string };

export interface AsciiOptions {
  /**
   * Output width in characters. This is the "quality" dial: ~40 is compact,
   * ~100 is detailed. Cost grows linearly, so high values stay cheap.
   * @default 64
   */
  columns?: number;
  /**
   * Width-to-height ratio of one character cell in the font you will render
   * with. Monospace glyphs are roughly twice as tall as they are wide.
   * @default 0.5
   */
  charAspect?: number;
  /** @default 'standard' */
  ramp?: Ramp;
  /**
   * Map bright pixels to sparse characters instead of dense ones. Leave off for
   * light-on-dark output, turn on for dark-on-light (print, light themes).
   * @default false
   */
  invert?: boolean;
  /** @default 'none' */
  color?: ColorMode;
  /**
   * Pixels at or below this alpha become blanks. Emoji are mostly transparent,
   * so this is what keeps the silhouette clean.
   * @default 0.35
   */
  alphaThreshold?: number;
  /**
   * Fine tune: <1 lifts midtones (more detail in shadows), >1 crushes them.
   * @default 1
   */
  gamma?: number;
  /**
   * Fine tune: contrast around mid-grey. 1 is untouched.
   * @default 1
   */
  contrast?: number;
  /**
   * Fine tune: brightness offset applied after gamma/contrast, in [-1, 1].
   * @default 0
   */
  brightness?: number;
}

export interface Cell {
  char: string;
  /** `#rrggbb`, present only when `color` is not `'none'`. */
  color?: string;
}

export interface AsciiArt {
  columns: number;
  rows: number;
  /** `rows` lines of `columns` cells. */
  cells: Cell[][];
  /** Plain-text rendering, newline separated, trailing blanks trimmed. */
  text: string;
}
