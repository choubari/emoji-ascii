/// <reference lib="webworker" />
import { animateRaster, rasterToAscii, toHtml, type AnimationOptions, type Raster } from 'emoji-ascii';

/**
 * Conversion runs here so dragging a slider never freezes the page. The main
 * thread rasterizes (workers cannot decode SVG everywhere) and sends pixels
 * once per emoji; later requests only send options.
 */
export type Request =
  | { type: 'raster'; key: string; raster: Raster }
  | { type: 'render'; id: number; key: string; options: AnimationOptions; animate: boolean };

export interface Rendered {
  id: number;
  columns: number;
  rows: number;
  fps: number;
  /** Plain text per frame (one frame for a still). */
  text: string[];
  /** Colored HTML per frame, when color is 'original'. */
  html: string[] | null;
  ms: number;
  /** A quick still sent while the animation is still being computed. */
  partial: boolean;
}

export type Response = ({ type: 'done' } & Rendered) | { type: 'error'; id: number; message: string };

const rasters = new Map<string, Raster>();

self.onmessage = (event: MessageEvent<Request>) => {
  const msg = event.data;
  if (msg.type === 'raster') {
    rasters.set(msg.key, msg.raster);
    if (rasters.size > 24) rasters.delete(rasters.keys().next().value!);
    return;
  }
  const t0 = performance.now();
  const post = (r: Response) => (self as unknown as Worker).postMessage(r);
  try {
    const raster = rasters.get(msg.key);
    if (!raster) throw new Error('Emoji not loaded yet');
    const { effect, frames, fps, intensity, direction, seed, ...still } = msg.options;
    const colored = msg.options.color === 'original';
    const pack = (arts: ReturnType<typeof rasterToAscii>[], partial: boolean): Response => ({
      type: 'done',
      id: msg.id,
      partial,
      columns: arts[0]!.columns,
      rows: arts[0]!.rows,
      fps: fps ?? 24,
      text: arts.map((a) => a.text),
      html: colored ? arts.map(toHtml) : null,
      ms: performance.now() - t0,
    });
    // A still first, in a few milliseconds; the animation follows.
    post(pack([rasterToAscii(raster, still)], msg.animate));
    if (msg.animate) post(pack(animateRaster(raster, msg.options).frames, false));
  } catch (error) {
    post({ type: 'error', id: msg.id, message: (error as Error).message });
  }
};
