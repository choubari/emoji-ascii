import { resolveRamp } from './ramps.js';
import type { AsciiArt, AsciiOptions, Cell, Raster } from './types.js';

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

const toHex = (r: number, g: number, b: number) =>
  '#' +
  [r, g, b]
    .map((c) => Math.round(clamp01(c / 255) * 255).toString(16).padStart(2, '0'))
    .join('');

/**
 * Number of character rows that keeps the source aspect ratio once the
 * non-square character cell is taken into account.
 */
export function rowsForColumns(raster: Pick<Raster, 'width' | 'height'>, columns: number, charAspect = 0.5) {
  return Math.max(1, Math.round((raster.height / raster.width) * columns * charAspect));
}

/**
 * Convert RGBA pixels into a grid of characters.
 *
 * Each output cell box-averages the source pixels it covers. Alpha decides
 * whether a cell is drawn at all (emoji are mostly transparent), luminance
 * decides which character it gets.
 */
export function rasterToAscii(raster: Raster, options: AsciiOptions = {}): AsciiArt {
  const {
    columns = 64,
    charAspect = 0.5,
    ramp = 'standard',
    invert = false,
    color = 'none',
    alphaThreshold = 0.35,
    gamma = 1,
    contrast = 1,
    brightness = 0,
  } = options;

  if (raster.width <= 0 || raster.height <= 0) {
    throw new Error('Raster must have a non-zero width and height');
  }
  if (columns < 1) throw new Error('`columns` must be at least 1');

  const chars = resolveRamp(ramp);
  const last = chars.length - 1;
  const rows = rowsForColumns(raster, columns, charAspect);
  const monoColor = typeof color === 'object' ? color.mono : null;
  const { width, height, data } = raster;

  const cells: Cell[][] = [];
  const lines: string[] = [];

  for (let row = 0; row < rows; row++) {
    const y0 = Math.floor((row * height) / rows);
    const y1 = Math.max(y0 + 1, Math.floor(((row + 1) * height) / rows));
    const line: Cell[] = [];
    let text = '';

    for (let col = 0; col < columns; col++) {
      const x0 = Math.floor((col * width) / columns);
      const x1 = Math.max(x0 + 1, Math.floor(((col + 1) * width) / columns));

      // Alpha-weighted average, so translucent pixels do not drag the color
      // toward black.
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = y0; y < y1; y++) {
        let i = (y * width + x0) * 4;
        for (let x = x0; x < x1; x++, i += 4) {
          const pa = data[i + 3]! / 255;
          r += data[i]! * pa;
          g += data[i + 1]! * pa;
          b += data[i + 2]! * pa;
          a += pa;
          n++;
        }
      }

      // `a === 0` is checked separately: with `alphaThreshold` at 0 the
      // coverage test passes, and dividing the color sums by zero would put
      // NaN through the ramp lookup and out as the string "undefined".
      const coverage = a / n;
      if (a === 0 || coverage < alphaThreshold) {
        line.push({ char: chars[0]! });
        text += chars[0];
        continue;
      }

      // `a` is the summed alpha, which is exactly the weight used above.
      const [rr, gg, bb] = [r / a, g / a, b / a];
      let lum = (0.2126 * rr + 0.7152 * gg + 0.0722 * bb) / 255;
      if (contrast !== 1) lum = (lum - 0.5) * contrast + 0.5;
      if (brightness !== 0) lum += brightness;
      lum = clamp01(lum);
      if (gamma !== 1) lum = Math.pow(lum, gamma);

      const density = invert ? 1 - lum : lum;
      const char = chars[Math.round(clamp01(density) * last)]!;

      const cell: Cell = { char };
      if (monoColor) cell.color = monoColor;
      else if (color === 'original') cell.color = toHex(rr, gg, bb);

      line.push(cell);
      text += char;
    }

    cells.push(line);
    lines.push(text.replace(/\s+$/, ''));
  }

  return { columns, rows, cells, text: lines.join('\n') };
}
