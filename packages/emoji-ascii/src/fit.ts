/** The size of a piece of art, in characters. */
export interface AsciiGrid {
  columns: number;
  rows: number;
}

type Style = Record<string, string>;

/**
 * Styles for the box around the art: the art's exact shape (a line is two
 * glyphs tall, so `columns` by `2 × rows` glyph widths in any monospace font),
 * as wide as its parent and never taller than a parent that has a height.
 */
export function asciiFrameStyle({ columns, rows }: AsciiGrid): Style {
  return {
    position: 'relative',
    width: '100%',
    maxHeight: '100%',
    aspectRatio: `${columns} / ${rows * 2}`,
    overflow: 'hidden',
    // Lets the text size itself from the box before any script runs.
    containerType: 'size',
  };
}

/**
 * Styles for the text itself. The font size here is only what shows before
 * `fitAscii` runs: it fits the box in browsers without a minimum font size.
 */
export function asciiTextStyle({ columns, rows }: AsciiGrid): Style {
  return {
    position: 'absolute',
    left: '0',
    top: '0',
    margin: '0',
    whiteSpace: 'pre',
    // A line two glyphs tall: the exact 1:2 cell the art is drawn for.
    lineHeight: '2ch',
    letterSpacing: '0',
    width: `${columns}ch`,
    height: `${rows * 2}ch`,
    // A monospace glyph is about 0.6em wide and a 2ch line about 1.2em tall.
    fontSize: `min(100cqw / ${columns * 0.6}, 100cqh / ${rows * 1.2})`,
    transformOrigin: '0 0',
  };
}

/** Text is drawn at this size, then scaled: well above any minimum font size. */
const DRAW_SIZE = '16px';

/**
 * Fit the art in `pre` to its parent element: the parent's width, and its
 * height when it has one. The text is drawn at a normal font size and scaled
 * with a CSS transform, so a browser's minimum font size cannot blow it up.
 * Applies the styles above to both elements. Returns a function that stops
 * following size changes.
 */
export function fitAscii(pre: HTMLElement, grid: AsciiGrid): () => void {
  const frame = pre.parentElement;
  if (!frame) throw new Error('fitAscii: the element needs a parent to fit in');
  Object.assign(frame.style, asciiFrameStyle(grid));
  Object.assign(pre.style, asciiTextStyle(grid), { fontSize: DRAW_SIZE });

  let stopped = false;
  const fit = () => {
    if (stopped) return;
    // Layout sizes ignore transforms, so this is the unscaled text.
    const w = pre.offsetWidth;
    const h = pre.offsetHeight;
    const W = frame.clientWidth;
    const H = frame.clientHeight;
    if (!w || !h || !W || !H) return;
    const s = Math.min(W / w, H / h);
    // Centred when the box is a different shape (a parent with a height).
    const x = Math.round((W - w * s) / 2 * 100) / 100;
    const y = Math.round((H - h * s) / 2 * 100) / 100;
    pre.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  };

  // The text resizes when a web font swaps in; the box when the page does.
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
  observer?.observe(frame);
  observer?.observe(pre);
  fit();
  return () => {
    stopped = true;
    observer?.disconnect();
  };
}
