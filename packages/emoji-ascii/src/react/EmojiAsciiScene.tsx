'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { mountEmojiScene, type Scene, type SceneOptions } from '../scene.js';
import type { EmojiAsciiError } from '../emoji.js';

export interface EmojiAsciiSceneProps extends SceneOptions {
  /** The scene fills this element: give it a size with CSS. */
  className?: string;
  style?: CSSProperties;
  onError?: (error: EmojiAsciiError) => void;
  /** Accessible description of the scene. */
  'aria-label'?: string;
}

/**
 * A live ASCII scene: an emoji, still or animated, over a background drawn
 * every frame that reacts to the pointer. Renders nothing on the server.
 */
export function EmojiAsciiScene({
  className,
  style,
  onError,
  'aria-label': label,
  ...options
}: EmojiAsciiSceneProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  // Functions (resolveUrl, fetch) are left out: they are usually inline.
  const key = JSON.stringify(options);

  useEffect(() => {
    let cancelled = false;
    mountEmojiScene(ref.current!, latest.current).then(
      (s) => {
        if (cancelled) s.destroy();
        else scene.current = s;
      },
      (error) => onErrorRef.current?.(error),
    );
    return () => {
      cancelled = true;
      scene.current?.destroy();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.update(latest.current).catch((error) => onErrorRef.current?.(error));
  }, [key]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ position: 'relative', overflow: 'hidden', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '2ch', ...style }}
      role="img"
      aria-label={label ?? `${options.emoji} as an animated ASCII scene`}
    />
  );
}
