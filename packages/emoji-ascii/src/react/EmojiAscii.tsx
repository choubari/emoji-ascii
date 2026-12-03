'use client';

import type { CSSProperties, ReactNode } from 'react';
import { AsciiArtView } from './AsciiArtView.js';
import { useEmojiAscii, type UseEmojiAsciiOptions } from './useEmojiAscii.js';

export interface EmojiAsciiProps extends UseEmojiAsciiOptions {
  /** The emoji to convert, e.g. `"\u{1f440}"`. */
  emoji: string;
  /** @default true */
  fluid?: boolean;
  fontSize?: string;
  className?: string;
  style?: CSSProperties;
  /** Shown while the artwork loads. */
  fallback?: ReactNode;
  /** Shown if the emoji has no artwork. Defaults to the emoji itself. */
  errorFallback?: ReactNode;
}

/**
 * Convert an emoji to ASCII art in the browser and render it.
 *
 * Rasterization is cached per emoji, so changing quality, ramp or color only
 * reruns the cheap character pass.
 */
export function EmojiAscii({
  emoji,
  fluid,
  fontSize,
  className,
  style,
  fallback = null,
  errorFallback,
  ...options
}: EmojiAsciiProps): ReactNode {
  const { art, error } = useEmojiAscii(emoji, options);

  if (error) return <>{errorFallback ?? emoji}</>;
  if (!art) return <>{fallback}</>;

  return (
    <AsciiArtView
      art={art}
      fluid={fluid}
      fontSize={fontSize}
      className={className}
      style={style}
      aria-label={`${emoji} as ASCII art`}
    />
  );
}
