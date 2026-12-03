/// <reference lib="webworker" />
import { animateRaster, rasterToAscii, toHtml, type AnimationOptions, type AsciiArt, type Raster } from 'emoji-ascii';

/**
 * One worker of a small pool. The main thread rasterizes (workers cannot
 * decode SVG everywhere) and sends pixels once per emoji; then each worker
 * renders either a still or one slice of an animation's frames.
 */
export type Request =
  | { type: 'raster'; key: string; raster: Raster }
  | { type: 'still'; id: number; key: string; options: AnimationOptions }
  | { type: 'slice'; id: number; key: string; options: AnimationOptions; from: number; to: number };

export interface Slice {
  id: number;
  columns: number;
  rows: number;
  text: string[];
  html: string[] | null;
}

export type Response = ({ type: 'done' } & Slice) | { type: 'error'; id: number; message: string };

const rasters = new Map<string, Raster>();

const pack = (id: number, arts: AsciiArt[], columns: number, rows: number, colored: boolean): Response => ({
  type: 'done',
  id,
  columns,
  rows,
  text: arts.map((a) => a.text),
  html: colored ? arts.map(toHtml) : null,
});

self.onmessage = (event: MessageEvent<Request>) => {
  const msg = event.data;
  const post = (r: Response) => (self as unknown as Worker).postMessage(r);
  if (msg.type === 'raster') {
    rasters.set(msg.key, msg.raster);
    if (rasters.size > 24) rasters.delete(rasters.keys().next().value!);
    return;
  }
  try {
    const raster = rasters.get(msg.key);
    if (!raster) throw new Error('Emoji not loaded yet');
    const colored = msg.options.color === 'original';
    if (msg.type === 'still') {
      const { effect, frames, fps, intensity, direction, seed, ...still } = msg.options;
      const art = rasterToAscii(raster, still);
      post(pack(msg.id, [art], art.columns, art.rows, colored));
    } else {
      const anim = animateRaster(raster, msg.options, { from: msg.from, to: msg.to });
      post(pack(msg.id, anim.frames, anim.columns, anim.rows, colored));
    }
  } catch (error) {
    post({ type: 'error', id: msg.id, message: (error as Error).message });
  }
};
