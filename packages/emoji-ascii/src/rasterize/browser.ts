import type { Raster } from '../types.js';
import type { Rasterizer } from './types.js';

function context(size: number) {
  if (typeof document === 'undefined') {
    throw new Error('Drawing an emoji needs a DOM (a browser page) or Node.js');
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not acquire a 2D canvas context');
  return ctx;
}

function pixels(ctx: CanvasRenderingContext2D, size: number): Raster {
  const { data, width, height } = ctx.getImageData(0, 0, size, size);
  return { width, height, data };
}

/** Canvas rasterizer: the default everywhere except Node. */
export const rasterizer: Rasterizer = {
  async drawSvg(svg, size) {
    const ctx = context(size);
    // A same-origin blob URL never taints the canvas, whatever CDN served it.
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.decoding = 'async';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('The browser could not decode the emoji SVG'));
        img.src = url;
      });
      ctx.drawImage(img, 0, 0, size, size);
      return pixels(ctx, size);
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  async drawText(emoji, size, fontFamily) {
    const ctx = context(size);
    ctx.font = `${Math.floor(size * 0.8)}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, size / 2, size * 0.54);
    return pixels(ctx, size);
  },
};
