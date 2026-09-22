import { useDeferredValue, useMemo, useState } from 'react';
import { search, useEmojiIndex } from '../emoji-index';

export interface EmojiPickerProps {
  selected: string;
  onSelect: (emoji: string) => void;
}

export function EmojiPicker({ selected, onSelect }: EmojiPickerProps) {
  const { entries, error, loading } = useEmojiIndex();
  const [query, setQuery] = useState('');

  // Typing stays responsive while the 1,700-entry scan catches up.
  const deferred = useDeferredValue(query);
  const results = useMemo(
    () => (entries ? search(entries, deferred) : []),
    [entries, deferred],
  );

  return (
    <div className="picker">
      <div className="search">
        <input
          type="search"
          value={query}
          placeholder="Search by name, keyword, or paste an emoji"
          aria-label="Search emoji"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {error && <p className="note error">{error.message}</p>}
      {loading && <p className="note">Loading emoji…</p>}

      {entries && results.length === 0 && (
        <p className="note">
          Nothing matches “{deferred}”. Twemoji does not ship artwork for every
          emoji, so a few are missing on purpose.
        </p>
      )}

      <ul className="grid" role="listbox" aria-label="Emoji">
        {results.map((entry) => (
          <li key={entry.e}>
            <button
              type="button"
              role="option"
              aria-selected={entry.e === selected}
              className="emoji"
              title={entry.n}
              onClick={() => onSelect(entry.e)}
            >
              <span aria-hidden>{entry.e}</span>
              <span className="sr-only">{entry.n}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
