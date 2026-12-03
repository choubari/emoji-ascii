import type { Raster } from '../types.js';

/** Platform half of loading: turn SVG text (or a system-font glyph) into pixels. */
export interface Rasterizer {
  drawSvg(svg: string, size: number): Promise<Raster>;
  /** Draw with the platform's emoji font. Only browsers have one. */
  drawText?(emoji: string, size: number, fontFamily: string): Promise<Raster>;
}
