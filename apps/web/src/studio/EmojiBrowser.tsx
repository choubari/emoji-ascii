import { isEmoji } from 'emoji-ascii';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { search, useEmojiIndex, type EmojiEntry } from '../emoji-index';

const GROUP_ICONS: Record<string, string> = {
  'Smileys & Emotion': '😀',
  'People & Body': '👋',
  'Animals & Nature': '🦊',
  'Food & Drink': '🍕',
  'Travel & Places': '🚀',
  Activities: '⚽',
  Objects: '💡',
  Symbols: '❤️',
  Flags: '🏁',
};

const Grid = memo(function Grid({
  entries,
  selected,
  onSelect,
}: {
  entries: EmojiEntry[];
  selected: string;
  onSelect: (emoji: string) => void;
}) {
  return (
    <ul className="emoji-grid" role="listbox" aria-label="Emoji">
      {entries.map((entry) => (
        <li key={entry.e}>
          <button
            type="button"
            role="option"
            aria-selected={entry.e === selected}
            className={`emoji-cell${entry.u ? ' unsupported' : ''}`}
            title={entry.u ? `${entry.n} — not supported yet` : entry.n}
            onClick={() => onSelect(entry.e)}
          >
            <span aria-hidden>{entry.e}</span>
            <span className="sr-only">
              {entry.n}
              {entry.u ? ', not supported yet' : ''}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
});

export function EmojiBrowser({ selected, onSelect }: { selected: string; onSelect: (emoji: string) => void }) {
  const { index, entries, error, loading } = useEmojiIndex();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const deferred = useDeferredValue(query);

  const groups = useMemo(() => [...new Set((entries ?? []).map((e) => e.g))], [entries]);
  const results = useMemo(() => {
    if (!entries) return [];
    if (deferred.trim()) return search(entries, deferred);
    return group ? entries.filter((e) => e.g === group) : entries;
  }, [entries, deferred, group]);

  // A pasted emoji the index does not know (brand new, or a variant) can
  // still be tried: the studio reports exactly why if it cannot be drawn.
  const pasted = query.trim();
  const unknownPaste = entries && isEmoji(pasted) && !entries.some((e) => e.e === pasted) ? pasted : null;

  return (
    <div className="browser">
      <div className="browser-search">
        <input
          type="search"
          value={query}
          placeholder="Search or paste an emoji"
          aria-label="Search emoji by name or keyword, or paste one"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) onSelect(results[0].e);
          }}
        />
      </div>

      {!deferred.trim() && groups.length > 0 && (
        <div className="group-tabs" role="tablist" aria-label="Categories">
          <button type="button" role="tab" aria-selected={group === null} onClick={() => setGroup(null)} title="All">
            ✦
          </button>
          {groups.map((g) => (
            <button key={g} type="button" role="tab" aria-selected={group === g} title={g} onClick={() => setGroup(g)}>
              {GROUP_ICONS[g] ?? g[0]}
            </button>
          ))}
        </div>
      )}

      <div className="browser-scroll">
        {error && <p className="note error">{error.message}</p>}
        {loading && <p className="note">Loading emoji…</p>}
        {unknownPaste && (
          <button type="button" className="paste-try" onClick={() => onSelect(unknownPaste)}>
            Try <span>{unknownPaste}</span> — it is not in our list yet
          </button>
        )}
        {entries && results.length === 0 && !unknownPaste && <p className="note">Nothing matches “{deferred}”.</p>}
        <Grid entries={results} selected={selected} onSelect={onSelect} />
      </div>

      {index && (
        <p className="browser-foot">
          {index.supported ?? index.count} of {index.count} emoji supported · Twemoji {index.twemoji} · by{' '}
          <a href="https://choubari.com" target="_blank" rel="noopener">
            choubari.com
          </a>
        </p>
      )}
    </div>
  );
}
