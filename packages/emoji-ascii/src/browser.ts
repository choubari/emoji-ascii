import { twemojiUrl } from './twemoji.js';
import type { Raster } from './types.js';

export interface RasterizeOptions {
  /**
   * Square canvas edge in pixels. It only needs to comfortably exceed the
   * column count; past that, extra pixels are averaged away.
   * @default 256
   */
  size?: number;
  /**
   * `twemoji` renders Twitter's open-licensed SVGs, so every visitor sees the
   * same art. `system` uses the visitor's own emoji font.
   * @default 'twemoji'
   */
  source?: 'twemoji' | 'system';
  /** Font stack used when `source` is `'system'`. */
  fontFamily?: string;
  /** Override the SVG URL, e.g. to serve Twemoji from your own domain. */
  resolveUrl?: (emoji: string) => string;
}

const SYSTEM_EMOJI_FONT =
  '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';

function context(size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not acquire a 2D canvas context');
  return ctx;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // jsDelivr replies with `Access-Control-Allow-Origin: *`; without this the
    // canvas is tainted and `getImageData` throws.
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load emoji image: ${url}`));
    img.src = url;
  });
}

/** Draw an emoji to an offscreen canvas and hand back its pixels. */
export async function rasterizeEmoji(
  emoji: string,
  options: RasterizeOptions = {},
): Promise<Raster> {
  const { size = 256, source = 'twemoji', fontFamily = SYSTEM_EMOJI_FONT, resolveUrl } = options;
  const ctx = context(size);

  if (source === 'system') {
    ctx.font = `${Math.floor(size * 0.85)}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, size / 2, size / 2);
  } else {
    const img = await loadImage((resolveUrl ?? twemojiUrl)(emoji));
    // Twemoji SVGs are square; a small inset keeps antialiased edges intact.
    const pad = size * 0.04;
    ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
  }

  const { data, width, height } = ctx.getImageData(0, 0, size, size);
  return { width, height, data };
}
