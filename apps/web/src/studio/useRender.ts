import { useEffect, useRef, useState } from 'react';
import { EmojiAsciiError, loadEmoji, type AnimationOptions } from 'emoji-ascii';
import type { Rendered, Request, Response } from './render.worker';

export type RenderState =
  | { status: 'loading' }
  | { status: 'ready'; result: Rendered; stale: boolean }
  | { status: 'error'; error: EmojiAsciiError | Error };

let worker: Worker | null = null;
const listeners = new Map<number, (r: Response) => void>();
function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<Response>) => {
      listeners.get(e.data.id)?.(e.data);
      if (e.data.type === 'error' || !e.data.partial) listeners.delete(e.data.id);
    };
  }
  return worker;
}
// Mirrors the worker's raster cache (same size, same eviction order), so we
// know when pixels must be sent again.
const sent = new Set<string>();
function markSent(key: string) {
  sent.add(key);
  if (sent.size > 24) sent.delete(sent.values().next().value!);
}
let nextId = 1;

/**
 * Render `emoji` with `options` off the main thread. Keeps showing the last
 * result (marked stale) while a new one is computed, and drops results that
 * arrive after a newer request — so fast slider drags never flicker.
 */
export function useRender(emoji: string, options: AnimationOptions, animate: boolean): RenderState {
  const [state, setState] = useState<RenderState>({ status: 'loading' });
  const latest = useRef(0);
  const key = JSON.stringify([options, animate]);

  useEffect(() => {
    const id = nextId++;
    latest.current = id;
    let cancelled = false;
    setState((s) => (s.status === 'ready' ? { ...s, stale: true } : s));

    // Coalesce bursts (slider drags) into one request.
    const timer = setTimeout(async () => {
      try {
        const raster = await loadEmoji(emoji);
        if (cancelled) return;
        const w = getWorker();
        if (!sent.has(emoji)) {
          w.postMessage({ type: 'raster', key: emoji, raster } satisfies Request);
          markSent(emoji);
        }
        listeners.set(id, (r) => {
          if (cancelled || id !== latest.current) return;
          if (r.type === 'error') setState({ status: 'error', error: new Error(r.message) });
          // A partial result (the still before the animation) shows at once
          // but stays marked as in progress.
          else setState({ status: 'ready', result: r, stale: r.partial });
        });
        w.postMessage({ type: 'render', id, key: emoji, options, animate } satisfies Request);
      } catch (error) {
        if (!cancelled) setState({ status: 'error', error: error as Error });
      }
    }, 40);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- options serialized into key
  }, [emoji, key]);

  // A new emoji shows a loading state rather than the previous emoji.
  useEffect(() => setState({ status: 'loading' }), [emoji]);

  return state;
}
