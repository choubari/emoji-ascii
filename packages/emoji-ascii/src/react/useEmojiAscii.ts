'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { rasterToAscii, withQuality } from '../index.js';
import { loadEmoji, type LoadOptions } from '../load.js';
import type { Raster } from '../types.js';
import type { AsciiArt, AsciiOptions, QualityPreset } from '../index.js';

export interface UseEmojiAsciiOptions extends AsciiOptions, LoadOptions {
  /** Shorthand for a sensible `columns` + `ramp` pair. @default 'balanced' */
  quality?: QualityPreset;
}

export interface UseEmojiAsciiResult {
  art: AsciiArt | null;
  loading: boolean;
  error: Error | null;
}

/**
 * Convert an emoji to ASCII art in the browser. Returns `null` on the first
 * render and during SSR, since rasterization needs a canvas.
 */
export function useEmojiAscii(
  emoji: string,
  options: UseEmojiAsciiOptions = {},
): UseEmojiAsciiResult {
  const {
    quality = 'balanced',
    size,
    source,
    fontFamily,
    resolveUrl,
    ...asciiOptions
  } = options;

  // Serialized so callers can pass object literals without thrashing effects.
  const asciiKey = JSON.stringify([quality, asciiOptions]);
  const rasterKey = JSON.stringify([emoji, size, source, fontFamily]);

  const [raster, setRaster] = useState<Raster | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const resolveUrlRef = useRef(resolveUrl);
  resolveUrlRef.current = resolveUrl;

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setRaster(null);

    loadEmoji(emoji, { size, source, fontFamily, resolveUrl: resolveUrlRef.current }).then(
      (result) => {
        if (!cancelled) setRaster(result);
      },
      (cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause : new Error(String(cause)));
      },
    );

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- inputs are serialized into rasterKey
  }, [rasterKey]);

  const art = useMemo(
    () => (raster ? rasterToAscii(raster, withQuality(quality, asciiOptions)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- inputs are serialized into asciiKey
    [raster, asciiKey],
  );

  return { art, loading: !art && !error, error };
}
