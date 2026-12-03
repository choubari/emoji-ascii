import { animateRaster, type AnimationOptions, type AsciiAnimation } from './animate.js';
import { rasterToAscii } from './ascii.js';
import { loadEmoji, type LoadOptions } from './load.js';
import type { AsciiArt, AsciiOptions } from './types.js';

const LOAD_KEYS = ['size', 'source', 'fontFamily', 'resolveUrl', 'fetch'] as const;

function split<T extends object>(options: T & LoadOptions): [LoadOptions, T] {
  const load: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(options)) {
    if ((LOAD_KEYS as readonly string[]).includes(k)) load[k] = v;
    else rest[k] = v;
  }
  return [load as LoadOptions, rest as T];
}

export type EmojiAsciiOptions = AsciiOptions & LoadOptions;
export type EmojiAnimationOptions = AnimationOptions & LoadOptions;

/**
 * Convert one emoji to ASCII art. Works in browsers and in Node (Node needs
 * the optional `@resvg/resvg-js` dependency).
 *
 * @example
 * const art = await emojiToAscii('🦊', { columns: 48, color: 'original' });
 * console.log(art.text);
 */
export async function emojiToAscii(emoji: string, options: EmojiAsciiOptions = {}): Promise<AsciiArt> {
  const [load, ascii] = split<AsciiOptions>(options);
  return rasterToAscii(await loadEmoji(emoji, load), ascii);
}

/**
 * Render a looping ASCII animation of one emoji. Every frame is computed up
 * front; play it with `playAscii`, `<emoji-ascii>`, or `animationToText` +
 * your own loop.
 *
 * @example
 * const anim = await emojiToAnimation('🚀', { effect: ['fly', 'trail'] });
 */
export async function emojiToAnimation(
  emoji: string,
  options: EmojiAnimationOptions = {},
): Promise<AsciiAnimation> {
  const [load, anim] = split<AnimationOptions>(options);
  return animateRaster(await loadEmoji(emoji, load), anim);
}
