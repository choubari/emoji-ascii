/** Pinned so output is byte-identical across machines and over time. */
export const TWEMOJI_VERSION = '16.0.1';
export const TWEMOJI_BASE = `https://cdn.jsdelivr.net/gh/jdecked/twemoji@${TWEMOJI_VERSION}/assets/svg`;

const ZWJ = 0x200d;
const VARIATION_SELECTOR_16 = 0xfe0f;

/**
 * Twemoji's filename for an emoji: hyphen-joined lowercase codepoints.
 *
 * The variation selector is dropped from plain sequences (`1f6e0-fe0f` is
 * filed as `1f6e0`) but kept inside ZWJ sequences, where it is part of the
 * name (`1f3f3-fe0f-200d-1f308`). This mirrors Twemoji's own `grabTheRightIcon`
 * — getting it backwards 404s on flags, keycaps and family sequences.
 */
export function twemojiCodepoints(emoji: string): string {
  const points = [...emoji].map((c) => c.codePointAt(0)!);
  const hasZwj = points.includes(ZWJ);
  return points
    .filter((point) => hasZwj || point !== VARIATION_SELECTOR_16)
    .map((point) => point.toString(16))
    .join('-');
}

export function twemojiUrl(emoji: string): string {
  return `${TWEMOJI_BASE}/${twemojiCodepoints(emoji)}.svg`;
}
