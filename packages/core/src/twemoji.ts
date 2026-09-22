/** Pinned so output is byte-identical across machines and over time. */
export const TWEMOJI_VERSION = '16.0.1';
export const TWEMOJI_BASE = `https://cdn.jsdelivr.net/gh/jdecked/twemoji@${TWEMOJI_VERSION}/assets/svg`;

/**
 * Twemoji's filename for an emoji: hyphen-joined lowercase codepoints with the
 * variation selector dropped, except in keycaps where it is part of the name.
 */
export function twemojiCodepoints(emoji: string): string {
  const points = [...emoji].map((c) => c.codePointAt(0)!);
  const isKeycap = points.includes(0x20e3);
  return points
    .filter((p) => isKeycap || p !== 0xfe0f)
    .map((p) => p.toString(16))
    .join('-');
}

export function twemojiUrl(emoji: string): string {
  return `${TWEMOJI_BASE}/${twemojiCodepoints(emoji)}.svg`;
}
