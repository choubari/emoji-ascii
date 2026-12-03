'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { AnimationText, AsciiAnimation } from '../animate.js';
import { playAscii, type PlayerOptions } from '../player.js';

export interface AsciiPlayerProps extends PlayerOptions {
  /** Frames from `emojiToAnimation`, or the compact `animationToText` form. */
  animation: AsciiAnimation | AnimationText;
  /** Size the text so the art spans its container's width. @default true */
  fluid?: boolean;
  fontSize?: string;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/**
 * Play precomputed frames. Pair it with a Server Component that calls
 * `emojiToAnimation` at build time: the browser then only swaps strings.
 * The first frame is server-rendered, so there is no flash of empty space.
 */
export function AsciiPlayer({
  animation,
  fluid = true,
  fontSize,
  className,
  style,
  'aria-label': label = 'Animated ASCII art',
  ...player
}: AsciiPlayerProps): ReactNode {
  const pre = useRef<HTMLPreElement>(null);
  const first = animation.frames[0];
  const html = 'html' in animation && animation.html === true;
  const firstText = typeof first === 'string' ? (html ? first.replace(/<[^>]+>/g, '') : first) : (first?.text ?? '');
  // Older or hand-made frame files may not say their width: then the widest
  // line of any frame is the best guess (lines are trimmed at the right).
  const columns =
    animation.columns ??
    Math.max(
      1,
      ...(animation.frames as (string | { text: string })[]).flatMap((f) =>
        (typeof f === 'string' ? (html ? f.replace(/<[^>]+>/g, '') : f) : f.text).split('\n').map((l) => [...l].length),
      ),
    );

  useEffect(() => {
    const p = playAscii(pre.current!, animation, player);
    return () => p.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the frames change
  }, [animation]);

  return (
    <div className={className} style={{ containerType: fluid ? 'inline-size' : undefined, ...style }}>
      <pre
        ref={pre}
        role="img"
        aria-label={label}
        style={{
          fontFamily: MONO,
          fontSize: fluid ? `calc(100cqw / ${columns} / 0.6)` : fontSize,
          // A line two glyphs tall: an exact 1:2 cell in any monospace font.
          lineHeight: '2ch',
          margin: 0,
          whiteSpace: 'pre',
        }}
      >
        {firstText}
      </pre>
    </div>
  );
}
