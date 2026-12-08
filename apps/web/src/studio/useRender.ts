import { useEffect, useRef, useState } from 'react';
import { EmojiAsciiError, loadEmoji, type AnimationOptions } from 'emoji-ascii';
import type { Request, Response, Slice } from './render.worker';

export interface Rendered {
  columns: number;
  rows: number;
  fps: number;
  /** Plain text per frame (one frame for a still). */
  text: string[];
  /** Colored HTML per frame, when color is 'original'. */
  html: string[] | null;
  ms: number;
  /** A quick still shown while the animation is still being rendered. */
  partial: boolean;
  /** What it was drawn with: the stage sizes glyphs for this, not the newest settings. */
  mode: string;
  ramp: string;
}

export type RenderState =
  | { status: 'loading' }
  | { status: 'ready'; result: Rendered; stale: boolean }
  | { status: 'error'; error: EmojiAsciiError | Error };

// A small pool: an animation's frames are split across workers and rendered
// in parallel, which divides the wait by the number of cores used.
const POOL_SIZE = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
let pool: Worker[] | null = null;
const listeners = new Map<number, (r: Response) => void>();

function workers() {
  if (!pool) {
    pool = Array.from({ length: POOL_SIZE }, () => {
      const w = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Response>) => {
        listeners.get(e.data.id)?.(e.data);
        listeners.delete(e.data.id);
      };
      return w;
    });
  }
  return pool;
}

/** Start the workers early, so the first animation does not wait for them. */
export function prewarm() {
  workers();
}

// Which emoji each worker already has pixels for (mirrors its cache).
const sent = new Map<Worker, string[]>();
function ensureRaster(w: Worker, key: string, raster: Request & { type: 'raster' }) {
  const keys = sent.get(w) ?? [];
  if (keys.includes(key)) return;
  w.postMessage(raster);
  keys.push(key);
  if (keys.length > 24) keys.shift();
  sent.set(w, keys);
}

let nextId = 1;
function call(w: Worker, msg: Request): Promise<Slice> {
  return new Promise((resolve, reject) => {
    const id = (msg as { id: number }).id;
    listeners.set(id, (r) => (r.type === 'error' ? reject(new Error(r.message)) : resolve(r)));
    w.postMessage(msg);
  });
}

// Recent results, so stepping back to an earlier setting is instant.
const cache = new Map<string, Rendered>();
function remember(key: string, value: Rendered) {
  cache.delete(key);
  cache.set(key, value);
  if (cache.size > 16) cache.delete(cache.keys().next().value!);
}

/**
 * Render `emoji` with `options` off the main thread. Shows a still at once,
 * then the animation once every worker has returned its slice. Results that
 * arrive after a newer request are dropped, so fast slider drags never flicker.
 */
export function useRender(emoji: string, options: AnimationOptions, animate: boolean): RenderState {
  const [state, setState] = useState<RenderState>({ status: 'loading' });
  const latest = useRef('');
  const key = JSON.stringify([emoji, options, animate]);

  useEffect(() => {
    latest.current = key;
    const hit = cache.get(key);
    if (hit) {
      setState({ status: 'ready', result: hit, stale: false });
      return;
    }
    let cancelled = false;
    const current = () => !cancelled && latest.current === key;
    setState((s) => (s.status === 'ready' ? { ...s, stale: true } : s));

    // Coalesce bursts (slider drags) into one request.
    const timer = setTimeout(async () => {
      const t0 = performance.now();
      try {
        const raster = await loadEmoji(emoji);
        if (!current()) return;
        const pool = workers();
        const rasterMsg = { type: 'raster', key: emoji, raster } as const;
        pool.forEach((w) => ensureRaster(w, emoji, rasterMsg));

        const still = await call(pool[0]!, { type: 'still', id: nextId++, key: emoji, options });
        if (!current()) return;
        const drawn = { mode: options.mode ?? 'shape', ramp: options.ramp ?? 'standard' };
        const stillResult: Rendered = { ...still, ...drawn, fps: options.fps ?? 16, ms: performance.now() - t0, partial: animate };
        if (!animate) {
          remember(key, stillResult);
          setState({ status: 'ready', result: stillResult, stale: false });
          return;
        }
        setState({ status: 'ready', result: stillResult, stale: true });

        const total = Math.max(1, Math.round(options.frames ?? 40));
        const per = Math.ceil(total / pool.length);
        const slices = await Promise.all(
          pool.map((w, i) =>
            i * per < total
              ? call(w, { type: 'slice', id: nextId++, key: emoji, options, from: i * per, to: Math.min(total, (i + 1) * per) })
              : Promise.resolve(null),
          ),
        );
        if (!current()) return;
        const parts = slices.filter((s): s is Slice => s !== null);
        const result: Rendered = {
          columns: parts[0]!.columns,
          rows: parts[0]!.rows,
          fps: options.fps ?? 16,
          text: parts.flatMap((p) => p.text),
          html: parts[0]!.html ? parts.flatMap((p) => p.html!) : null,
          ms: performance.now() - t0,
          partial: false,
          ...drawn,
        };
        remember(key, result);
        setState({ status: 'ready', result, stale: false });
      } catch (error) {
        if (current()) setState({ status: 'error', error: error as Error });
      }
    }, 30);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- everything is in key
  }, [key]);

  // A new emoji shows a loading state rather than the previous emoji.
  useEffect(() => setState((s) => (cache.has(key) ? s : { status: 'loading' })), [emoji]);

  return state;
}
