import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { TWEMOJI_VERSION, twemojiCodepoints, twemojiUrl } from '@choubari/emoji-ascii';
import type { Raster } from '@choubari/emoji-ascii';

const CACHE_DIR = join(tmpdir(), `emoji-ascii-twemoji-${TWEMOJI_VERSION}`);

/** Fetch an emoji's Twemoji SVG, caching it so repeat builds stay offline. */
export async function fetchEmojiSvg(emoji: string): Promise<string> {
  const file = join(CACHE_DIR, `${twemojiCodepoints(emoji)}.svg`);
  try {
    return await readFile(file, 'utf8');
  } catch {
    // Not cached yet.
  }

  const url = twemojiUrl(emoji);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`No Twemoji artwork for ${emoji} (${res.status} from ${url})`);
  }
  const svg = await res.text();

  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(file, svg, 'utf8');
  return svg;
}

/** Rasterize an emoji to RGBA pixels at `size` x `size`. */
export async function rasterizeEmoji(emoji: string, size = 256): Promise<Raster> {
  const svg = await fetchEmojiSvg(emoji);
  const image = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render();
  return { width: image.width, height: image.height, data: image.pixels };
}
