import { Fragment, type CSSProperties, type ReactNode } from 'react';
import type { AsciiArt, Cell } from '../index.js';

export interface AsciiArtViewProps {
  art: AsciiArt;
  /**
   * Size the text so the art spans its container's width, instead of using a
   * fixed font size. The wrapper becomes the query container.
   * @default true
   */
  fluid?: boolean;
  /** Font size used when `fluid` is off. */
  fontSize?: string;
  className?: string;
  style?: CSSProperties;
  /** Announced to assistive tech, which cannot make sense of a character grid. */
  'aria-label'?: string;
}

/** Runs of cells sharing one color, so we emit spans instead of one per glyph. */
function runs(row: Cell[]): { text: string; color?: string }[] {
  const out: { text: string; color?: string }[] = [];
  for (const cell of row) {
    const last = out[out.length - 1];
    if (last && last.color === cell.color) last.text += cell.char;
    else out.push({ text: cell.char, color: cell.color });
  }
  return out;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/**
 * Render an already-converted `AsciiArt`. Use this for art baked at build time;
 * use `EmojiAscii` to convert in the browser.
 */
export function AsciiArtView({
  art,
  fluid = true,
  fontSize,
  className,
  style,
  'aria-label': ariaLabel,
}: AsciiArtViewProps): ReactNode {
  const colored = art.cells.some((row) => row.some((cell) => cell.color));

  return (
    // The query container has to be an ancestor: `cqw` on the element that
    // declares `container-type` would resolve against *its* container, not itself.
    <div className={className} style={{ containerType: fluid ? 'inline-size' : undefined, ...style }}>
      <pre
        role="img"
        aria-label={ariaLabel ?? `ASCII art, ${art.columns} by ${art.rows} characters`}
        style={{
          fontFamily: MONO,
          // A monospace glyph is ~0.6em wide, so this makes `columns`
          // characters span exactly the container width.
          fontSize: fluid ? `calc(100cqw / ${art.columns} / 0.6)` : fontSize,
          // The art is drawn for cells twice as tall as wide (`charAspect:
          // 0.5`). `ch` is one glyph's advance in this font, so a 2ch line
          // gives that exact cell in any monospace font: never stretched.
          lineHeight: '2ch',
          margin: 0,
          whiteSpace: 'pre',
        }}
      >
        {colored
          ? art.cells.map((row, y) => (
              <Fragment key={y}>
                {runs(row).map((run, i) => (
                  <span key={i} style={run.color ? { color: run.color } : undefined}>
                    {run.text}
                  </span>
                ))}
                {'\n'}
              </Fragment>
            ))
          : art.text}
      </pre>
    </div>
  );
}
