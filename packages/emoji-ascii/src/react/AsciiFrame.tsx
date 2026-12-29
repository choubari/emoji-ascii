'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { asciiFrameStyle, asciiTextStyle, fitAscii } from '../fit.js';

export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/**
 * The art's `<pre>` in a box of the art's shape, scaled to fit it once
 * mounted. Server-rendered with a font size that already fits in most
 * browsers. Internal: shared by the fluid components.
 */
export function AsciiFrame({
  columns,
  rows,
  label,
  preRef,
  children,
}: {
  columns: number;
  rows: number;
  label: string;
  preRef?: RefObject<HTMLPreElement | null>;
  children?: ReactNode;
}): ReactNode {
  const own = useRef<HTMLPreElement>(null);
  const pre = preRef ?? own;

  useEffect(() => {
    if (pre.current && columns && rows) return fitAscii(pre.current, { columns, rows });
  }, [pre, columns, rows]);

  return (
    <div style={asciiFrameStyle({ columns, rows }) as CSSProperties}>
      <pre ref={pre} role="img" aria-label={label} style={{ ...(asciiTextStyle({ columns, rows }) as CSSProperties), fontFamily: MONO }}>
        {children}
      </pre>
    </div>
  );
}
