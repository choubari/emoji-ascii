import { useEffect, useState } from 'react';
import { AsciiArtView } from '@choubari/emoji-ascii-react';
import type { AsciiArt } from '@choubari/emoji-ascii';

export interface OutputProps {
  emoji: string;
  art: AsciiArt | null;
  error: Error | null;
}

type CopyState = 'idle' | 'copied' | 'failed';

function useCopy() {
  const [state, setState] = useState<CopyState>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 1800);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      // Clipboard access is blocked in some contexts; say so rather than
      // pretending it worked.
      setState('failed');
    }
  };

  return { state, copy };
}

function download(emoji: string, text: string) {
  const blob = new Blob([`${text}\n`], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${[...emoji].map((c) => c.codePointAt(0)!.toString(16)).join('-')}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

export function Output({ emoji, art, error }: OutputProps) {
  const { state, copy } = useCopy();

  return (
    <div className="output">
      <div className="stage">
        {error ? (
          <p className="note error">{error.message}</p>
        ) : art ? (
          <AsciiArtView art={art} className="art" aria-label={`${emoji} as ASCII art`} />
        ) : (
          <p className="note">Rendering…</p>
        )}
      </div>

      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={!art}
          onClick={() => art && copy(art.text)}
        >
          {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy blocked' : 'Copy text'}
        </button>
        <button type="button" disabled={!art} onClick={() => art && download(emoji, art.text)}>
          Download .txt
        </button>
        {art && (
          <span className="dims">
            {art.columns} × {art.rows}
          </span>
        )}
      </div>

      {/* Announced for screen readers, which get no feedback from the label swap. */}
      <p role="status" aria-live="polite" className="sr-only">
        {state === 'copied' ? 'ASCII art copied to the clipboard' : ''}
      </p>
    </div>
  );
}
