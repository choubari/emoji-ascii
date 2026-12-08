/** Raw RGBA pixels, the single input format every rasterizer produces. */
export interface Raster {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, row-major — same layout as `ImageData.data`. */
  data: Uint8ClampedArray | Uint8Array;
}

/** A named character ramp, or a custom string ordered from lightest to densest. */
export type Ramp = keyof typeof import('./ramps.js').RAMPS | (string & {});

/** A named character set, or any string of printable ASCII characters. */
export type Charset = keyof typeof import('./ramps.js').CHARSETS | (string & {});

export type ColorMode =
  /** Plain characters, no color information. */
  | 'none'
  /** Every cell carries the averaged color of the source pixels. */
  | 'original'
  /** Every cell carries the same color. */
  | { mono: string };

/**
 * How characters are chosen.
 * - `shape`: match each cell's pattern against real glyph shapes, so edges are
 *   drawn with `/ \ | _ ( )`. The highest-quality ASCII mode.
 * - `ramp`: classic brightness → character lookup along `ramp`.
 * - `braille`: 2×4 dots per character (U+2800 block). Highest resolution.
 * - `quadrants`: 2×2 block elements per character. Crisp, chunky pixels.
 */
export type RenderMode = 'shape' | 'ramp' | 'braille' | 'quadrants';

export type Dither = 'none' | 'floyd-steinberg' | 'atkinson' | 'ordered';

export interface AsciiOptions {
  /**
   * Output width in characters — the resolution dial.
   * @default 64
   */
  columns?: number;
  /**
   * Width-to-height ratio of one character cell in the font you will render
   * with. 0.5 matches a monospace font at `line-height: 1.2`.
   * @default 0.5
   */
  charAspect?: number;
  /** @default 'shape' */
  mode?: RenderMode;
  /** Characters available to `mode: 'shape'`. @default 'standard' */
  charset?: Charset;
  /**
   * Ordered characters, lightest first. Used by `mode: 'ramp'`, and by
   * `mode: 'shape'` for flat areas with no edges to follow.
   * @default 'standard'
   */
  ramp?: Ramp;
  /**
   * Off: bright pixels get dense glyphs (light text on a dark background).
   * On: dark pixels get dense glyphs (dark text on a light background).
   * @default false
   */
  invert?: boolean;
  /** @default 'none' */
  color?: ColorMode;
  /**
   * The art will sit on a light page: with `color: 'original'`, colors too
   * pale to read there (a yellow face on white) are darkened to at least
   * ~3.5:1 contrast. Colors keep their order, so shading and inner outlines
   * stay visible, and stay vivid (yellow turns amber, not olive). On by
   * default when `invert` is on.
   * @default false
   */
  onLight?: boolean;
  /**
   * With `color: 'original'`: how vivid the emoji's colors are. 0 is grey,
   * 1 keeps them, up to 2 makes them punchier. Raise it on light pages where
   * the colors look washed out.
   * @default 1
   */
  saturation?: number;
  /**
   * Turn the emoji, in degrees, counter-clockwise. The emoji is scaled down
   * to keep its corners in frame.
   * @default 0
   */
  rotate?: number;
  /**
   * How much of the image's shading is drawn, 0-1. Lower it to let the
   * outline carry the drawing; 0 is outline only. Keep it below `edges` so
   * outlines inside the shape stay visible.
   * @default 0.6
   */
  fill?: number;
  /**
   * Strength of the outline traced along silhouettes and color boundaries,
   * 0-1. This is what keeps eyes, mouths, flag details and rims readable.
   * @default 0.9
   */
  edges?: number;
  /**
   * Local contrast boost, 0-2. Pulls out features that sit close in brightness.
   * @default 0.6
   */
  detail?: number;
  /**
   * Fake volume, 0-1: shades the emoji as if lit from the top left, using its
   * silhouette as a height map. 0 keeps the flat emoji colors.
   * @default 0.4
   */
  depth?: number;
  /**
   * How hard `shape` mode commits to a direction within a cell, 1-4. Higher
   * gives crisper strokes, lower gives softer, rounder texture.
   * @default 1.8
   */
  sharpness?: number;
  /**
   * Stretch the emoji's own brightness range to the full ramp. Turn off to
   * keep absolute brightness (pale emoji stay pale).
   * @default true
   */
  normalize?: boolean;
  /**
   * Error diffusion for `ramp`, `braille` and `quadrants`. Ignored by `shape`.
   * @default 'none' (`'atkinson'` for braille)
   */
  dither?: Dither;
  /**
   * Coverage below which a cell is left blank, 0-1.
   * @default 0.08
   */
  alphaThreshold?: number;
  /** Fine tune: <1 lifts midtones, >1 crushes them. @default 1 */
  gamma?: number;
  /** Fine tune: contrast around mid-grey. @default 1 */
  contrast?: number;
  /** Fine tune: brightness offset in [-1, 1]. @default 0 */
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
  /**
   * The character empty cells are written as in `text` and `toHtml`. A space,
   * except in braille mode: there it is the blank braille pattern U+2800, so
   * every character on a line has the same width even when the browser draws
   * braille from a fallback font wider than a space.
   */
  blank?: string;
}
