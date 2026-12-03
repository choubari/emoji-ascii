import { useEffect, useState } from 'react';

export interface EmojiEntry {
  /** The emoji character. */
  e: string;
  /** Unicode name, e.g. `hammer and wrench`. */
  n: string;
  /** Unicode group, e.g. `Objects`. */
  g: string;
  /** Extra search keywords, space separated. */
  k: string;
  /** Set when Twemoji has no artwork for it yet. */
  u?: 1;
}

export interface EmojiIndex {
  twemoji: string;
  unicode?: string;
  count: number;
  supported?: number;
  emoji: EmojiEntry[];
}

/** 180KB of JSON, so it is fetched once and shared by every caller. */
let pending: Promise<EmojiIndex> | null = null;

function loadIndex(): Promise<EmojiIndex> {
  pending ??= fetch(`${import.meta.env.BASE_URL}emoji-index.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`Could not load the emoji index (${res.status})`);
      return res.json() as Promise<EmojiIndex>;
    })
    .catch((error: unknown) => {
      pending = null; // Let a retry succeed.
      throw error;
    });
  return pending;
}

export function useEmojiIndex() {
  const [index, setIndex] = useState<EmojiIndex | null>(null);
  const [entries, setEntries] = useState<EmojiEntry[] | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadIndex().then(
      (loaded) => {
        if (cancelled) return;
        setIndex(loaded);
        setEntries(loaded.emoji);
      },
      (cause: unknown) => !cancelled && setError(cause as Error),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return { index, entries, error, loading: !entries && !error };
}

/**
 * Rank matches so the obvious answer comes first: an exact name beats a name
 * prefix, which beats a word inside the name, which beats a keyword hit.
 */
function score(entry: EmojiEntry, query: string): number {
  const name = entry.n;
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(` ${query}`)) return 2;
  if (name.includes(query)) return 3;
  if (entry.k.startsWith(query) || entry.k.includes(` ${query}`)) return 4;
  if (entry.k.includes(query)) return 5;
  if (entry.g.toLowerCase().includes(query)) return 6;
  return -1;
}

/** Does the query contain an emoji the index knows? Lets people paste one in. */
export function findPasted(entries: EmojiEntry[], query: string): EmojiEntry | null {
  const trimmed = query.trim();
  if (!trimmed || /^[\w\s-]+$/.test(trimmed)) return null;
  return entries.find((entry) => entry.e === trimmed || trimmed.includes(entry.e)) ?? null;
}

export function search(entries: EmojiEntry[], query: string, limit = 240): EmojiEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;

  const pasted = findPasted(entries, q);
  if (pasted) return [pasted];

  const ranked: { entry: EmojiEntry; rank: number }[] = [];
  for (const entry of entries) {
    const rank = score(entry, q);
    if (rank >= 0) ranked.push({ entry, rank });
  }

  // Stable within a rank, so the index's own ordering (roughly Unicode order)
  // breaks ties predictably.
  ranked.sort((a, b) => a.rank - b.rank);
  return ranked.slice(0, limit).map(({ entry }) => entry);
}
