import { rasterizer as canvasRasterizer } from './rasterize/browser.js';
import type { Rasterizer } from './rasterize/types.js';
import { assertEmoji, EmojiAsciiError, emojiRequestUrl } from './emoji.js';
import { twemojiUrl } from './twemoji.js';
import type { Raster } from './types.js';

export interface LoadOptions {
  /**
   * Edge of the square the emoji is drawn into, in pixels. It only needs to
   * comfortably exceed `columns * 4`; past that, extra pixels are averaged away.
   * This is the source resolution, not the size the art shows at on a page.
   * @default 512
   */
  size?: number;
  /**
   * `twemoji` draws the pinned Twemoji artwork, so every visitor and every
   * build sees the same art. `system` uses the visitor's own emoji font
   * (browsers only; results differ by OS).
   * @default 'twemoji'
   */
  source?: 'twemoji' | 'system';
  /** Font stack used when `source` is `'system'`. */
  fontFamily?: string;
  /** Serve the artwork from elsewhere, e.g. a self-hosted Twemoji copy. */
  resolveUrl?: (emoji: string) => string;
  /**
   * Custom fetch, e.g. one with caching or a proxy. Results are cached by URL,
   * so the first fetch for an emoji is the one later calls share.
   */
  fetch?: typeof fetch;
}

const SYSTEM_EMOJI_FONT =
  '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';

/** Breathing room around the artwork, as a fraction of its size. */
const PAD = 0.04;

// A canvas by default. The Node entry (`dist/node.js`, picked by the "node"
// export condition) swaps in resvg before anything loads.
let rasterizer: Rasterizer = canvasRasterizer;

/** @internal Used by the Node entry. */
export function setRasterizer(next: Rasterizer) {
  rasterizer = next;
}

const svgCache = new Map<string, Promise<string>>();
const rasterCache = new Map<string, Promise<Raster>>();

async function fetchSvg(emoji: string, url: string, doFetch: typeof fetch): Promise<string> {
  let res: Response;
  try {
    res = await doFetch(url);
  } catch (cause) {
    throw new EmojiAsciiError('LOAD_FAILED', emoji, `Could not fetch the artwork for ${emoji} (${url})`, { cause });
  }
  // jsDelivr answers 404 for a filename Twemoji does not ship; that is how a
  // brand-new emoji shows up, so it gets its own code.
  if (res.status === 404) {
    throw new EmojiAsciiError(
      'UNSUPPORTED_EMOJI',
      emoji,
      `${emoji} is not supported yet: there is no artwork for it. Request it at ${emojiRequestUrl(emoji)}`,
    );
  }
  if (!res.ok) {
    throw new EmojiAsciiError('LOAD_FAILED', emoji, `Fetching the artwork for ${emoji} failed: HTTP ${res.status}`);
  }
  return res.text();
}

/** Inset the viewBox so antialiased edges never touch the border. */
function pad(svg: string): string {
  return svg.replace(/viewBox="([^"]+)"/, (_, box: string) => {
    const [x, y, w, h] = box.trim().split(/[\s,]+/).map(Number) as [number, number, number, number];
    if (![x, y, w, h].every(Number.isFinite)) return `viewBox="${box}"`;
    const px = w * PAD;
    const py = h * PAD;
    return `viewBox="${x - px} ${y - py} ${w + 2 * px} ${h + 2 * py}"`;
  });
}

/**
 * Fetch and draw an emoji, returning its pixels. Memoized: every caller asking
 * for the same emoji at the same size shares one fetch and one draw.
 *
 * Throws `EmojiAsciiError` with code `NOT_AN_EMOJI`, `UNSUPPORTED_EMOJI` or
 * `LOAD_FAILED`.
 */
export function loadEmoji(emoji: string, options: LoadOptions = {}): Promise<Raster> {
  let valid: string;
  try {
    valid = assertEmoji(emoji);
  } catch (error) {
    return Promise.reject(error);
  }
  const { size = 512, source = 'twemoji', fontFamily = SYSTEM_EMOJI_FONT, resolveUrl } = options;
  const url = source === 'twemoji' ? (resolveUrl ?? twemojiUrl)(valid) : '';
  const key = `${valid}|${size}|${source}|${source === 'system' ? fontFamily : url}`;

  let pending = rasterCache.get(key);
  if (!pending) {
    pending = (async () => {
      if (source === 'system') {
        if (!rasterizer.drawText) {
          throw new EmojiAsciiError('LOAD_FAILED', valid, "source: 'system' needs a browser; there is no emoji font here");
        }
        return rasterizer.drawText(valid, size, fontFamily);
      }
      let svg = svgCache.get(url);
      if (!svg) {
        svg = fetchSvg(valid, url, options.fetch ?? globalThis.fetch.bind(globalThis));
        svgCache.set(url, svg);
        svg.catch(() => svgCache.delete(url));
        if (svgCache.size > 128) svgCache.delete(svgCache.keys().next().value!);
      }
      const text = await svg;
      try {
        return await rasterizer.drawSvg(pad(text), size);
      } catch (cause) {
        throw new EmojiAsciiError('LOAD_FAILED', valid, `Could not draw ${valid}: ${(cause as Error).message}`, { cause });
      }
    })();
    rasterCache.set(key, pending);
    // A failure is not cached: going back online should be enough to retry.
    pending.catch(() => rasterCache.delete(key));
    if (rasterCache.size > 64) rasterCache.delete(rasterCache.keys().next().value!);
  }
  return pending;
}
