import { Fragment, type CSSProperties, type ReactNode } from 'react';
import type { AsciiArt, Cell } from '../index.js';
import { AsciiFrame, MONO } from './AsciiFrame.js';

export interface AsciiArtViewProps {
  art: AsciiArt;
  /**
   * Fit the art to the wrapper: its width, and its height when it has one.
   * Off, the text uses `fontSize` instead.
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
  const { columns, rows } = art;

  const content = colored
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
    : art.text;
  const label = ariaLabel ?? `ASCII art, ${columns} by ${rows} characters`;

  return (
    <div className={className} style={style}>
      {fluid ? (
        <AsciiFrame columns={columns} rows={rows} label={label}>
          {content}
        </AsciiFrame>
      ) : (
        <pre role="img" aria-label={label} style={{ fontFamily: MONO, fontSize, lineHeight: '2ch', margin: 0, whiteSpace: 'pre' }}>
          {content}
        </pre>
      )}
    </div>
  );
}
