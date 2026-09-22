import type { AsciiArt } from './types.js';

const escapeHtml = (s: string) =>
  s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));

/**
 * Render to HTML, coalescing runs of same-colored cells into one `<span>` so
 * a 100x100 grid stays a few hundred nodes instead of ten thousand.
 */
export function toHtml(art: AsciiArt): string {
  const lines = art.cells.map((row) => {
    let html = '';
    let run = '';
    let runColor: string | undefined;

    const flush = () => {
      if (!run) return;
      html += runColor
        ? `<span style="color:${runColor}">${escapeHtml(run)}</span>`
        : escapeHtml(run);
      run = '';
    };

    for (const cell of row) {
      if (cell.color !== runColor) {
        flush();
        runColor = cell.color;
      }
      run += cell.char;
    }
    flush();
    return html;
  });

  return lines.join('\n');
}

const ESC = '';

/** Render with 24-bit terminal color escapes. */
export function toAnsi(art: AsciiArt): string {
  const RESET = `${ESC}[0m`;
  return art.cells
    .map((row) => {
      let out = '';
      let current: string | undefined;
      for (const cell of row) {
        if (cell.color !== current) {
          if (current) out += RESET;
          current = cell.color;
          if (current) {
            const n = parseInt(current.slice(1), 16);
            out += `${ESC}[38;2;${(n >> 16) & 255};${(n >> 8) & 255};${n & 255}m`;
          }
        }
        out += cell.char;
      }
      return current ? out + RESET : out;
    })
    .join('\n');
}

/** Plain text, ready for a clipboard. */
export function toText(art: AsciiArt): string {
  return art.text;
}
