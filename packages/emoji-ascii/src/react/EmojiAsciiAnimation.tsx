'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { animateRaster, type AnimationOptions } from '../animate.js';
import { loadEmoji, type LoadOptions } from '../load.js';
import { playAscii, type PlayerOptions } from '../player.js';
import type { Raster } from '../types.js';
import { AsciiFrame, MONO } from './AsciiFrame.js';

export interface EmojiAsciiAnimationProps extends AnimationOptions, LoadOptions, PlayerOptions {
  emoji: string;
  /** Fit the art to the wrapper: its width, and its height when it has one. @default true */
  fluid?: boolean;
  fontSize?: string;
  className?: string;
  style?: CSSProperties;
  fallback?: ReactNode;
}

/**
 * A looping ASCII animation of an emoji. Frames are computed once per option
 * change; playback swaps strings outside React, so it never re-renders.
 */
export function EmojiAsciiAnimation({
  emoji,
  fluid = true,
  fontSize,
  className,
  style,
  fallback = null,
  size,
  source,
  fontFamily,
  resolveUrl,
  loop,
  autoplay,
  respectReducedMotion,
  pauseOffscreen,
  fps,
  ...options
}: EmojiAsciiAnimationProps): ReactNode {
  const [raster, setRaster] = useState<Raster | null>(null);
  const pre = useRef<HTMLPreElement>(null);
  const key = JSON.stringify(options);

  useEffect(() => {
    let cancelled = false;
    setRaster(null);
    loadEmoji(emoji, { size, source, fontFamily, resolveUrl }).then(
      (r) => !cancelled && setRaster(r),
      () => {},
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resolveUrl is usually an inline function
  }, [emoji, size, source, fontFamily]);

  const anim = useMemo(
    () => (raster ? animateRaster(raster, { ...options, fps }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- options are serialized into key
    [raster, key, fps],
  );

  useEffect(() => {
    if (!anim || !pre.current) return;
    const player = playAscii(pre.current, anim, { loop, autoplay, respectReducedMotion, pauseOffscreen });
    return () => player.destroy();
    // `fluid` swaps the <pre>, so the player has to follow it.
  }, [anim, loop, autoplay, respectReducedMotion, pauseOffscreen, fluid]);

  const columns = anim?.columns ?? 0;
  const rows = anim?.rows ?? 0;

  if (!anim) return <>{fallback}</>;
  const label = `${emoji} as animated ASCII art`;
  return (
    <div className={className} style={style}>
      {fluid ? (
        <AsciiFrame columns={columns} rows={rows} label={label} preRef={pre} />
      ) : (
        <pre
          ref={pre}
          role="img"
          aria-label={label}
          // A line two glyphs tall: an exact 1:2 cell in any monospace font.
          style={{ fontFamily: MONO, fontSize, lineHeight: '2ch', margin: 0, whiteSpace: 'pre' }}
        />
      )}
    </div>
  );
}
