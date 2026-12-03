import { twemojiCodepoints } from './twemoji.js';

/** Where people ask for an emoji that has no artwork yet. */
export const REPOSITORY_URL = 'https://github.com/choubari/emoji-ascii';

export type EmojiErrorCode =
  /** The input is not a single emoji (plain text, several emoji, empty). */
  | 'NOT_AN_EMOJI'
  /** A valid emoji, but no artwork exists for it yet — usually a brand-new one. */
  | 'UNSUPPORTED_EMOJI'
  /** The artwork could not be fetched or drawn (offline, blocked, CSP). */
  | 'LOAD_FAILED';

/**
 * The only error the emoji APIs throw. Check `code` to tell a typo from a
 * brand-new emoji from a network problem.
 */
export class EmojiAsciiError extends Error {
  readonly code: EmojiErrorCode;
  readonly emoji: string;

  constructor(code: EmojiErrorCode, emoji: string, message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = 'EmojiAsciiError';
    this.code = code;
    this.emoji = emoji;
    if (options?.cause !== undefined) (this as { cause?: unknown }).cause = options.cause;
  }

  /** A prefilled GitHub issue asking for this emoji to be supported. */
  get issueUrl(): string {
    return emojiRequestUrl(this.emoji);
  }
}

export function emojiRequestUrl(emoji: string): string {
  const params = new URLSearchParams({
    template: 'emoji-request.yml',
    title: `Support ${emoji} (${twemojiCodepoints(emoji)})`,
    emoji,
  });
  return `${REPOSITORY_URL}/issues/new?${params}`;
}

// `\p{RGI_Emoji}` (Unicode sets, ES2024) matches exactly the recommended emoji
// sequences, ZWJ families and flags included. Older engines fall back to a
// looser test that still rejects ordinary text.
const RGI = (() => {
  try {
    return new RegExp('^\\p{RGI_Emoji}$', 'v');
  } catch {
    return null;
  }
})();
const LOOSE = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]️?⃣)(?:[︎️⃣\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]|‍(?:\p{Extended_Pictographic}|\p{Emoji_Component}))*️?$/u;

/**
 * Whether `text` is exactly one emoji. Emoji typed without their variation
 * selector (`❤` rather than `❤️`) count, since that is how many keyboards
 * and editors insert them.
 */
export function isEmoji(text: string): boolean {
  if (!text || text.length > 64) return false;
  if (RGI) return RGI.test(text) || RGI.test(`${text}️`) || (text.endsWith('️') && RGI.test(text.slice(0, -1)));
  return LOOSE.test(text);
}

/** Throws `NOT_AN_EMOJI` unless `text` is a single emoji; returns it trimmed. */
export function assertEmoji(text: string): string {
  const emoji = typeof text === 'string' ? text.trim() : '';
  if (!isEmoji(emoji)) {
    throw new EmojiAsciiError(
      'NOT_AN_EMOJI',
      String(text),
      `${JSON.stringify(text)} is not a single emoji. emoji-ascii only converts emoji — not text, images or SVG.`,
    );
  }
  return emoji;
}
