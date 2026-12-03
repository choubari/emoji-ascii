import { useMemo, useState } from 'react';
import { CopyButton } from '../ui';
import { snippets, type SnippetId } from './snippets';
import type { Studio } from './state';

/**
 * The code for the current settings. Open by default; collapse it to one bar
 * to give the preview more room. Its height never changes with the settings.
 */
export function CodePanel({ studio, open, onToggle }: { studio: Studio; open: boolean; onToggle: () => void }) {
  const all = useMemo(() => snippets(studio), [studio]);
  const [tab, setTab] = useState<SnippetId>('react');
  const current = all.find((s) => s.id === tab) ?? all[0]!;

  return (
    <section className={`code${open ? ' open' : ''}`} aria-label="Use it">
      <header className="code-head">
        <button type="button" className="code-toggle" aria-expanded={open} onClick={onToggle}>
          <span className="code-caret" aria-hidden>
            ›
          </span>
          Code
        </button>
        <div className="tabs" role="tablist" aria-label="Snippet language">
          {all.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={s.id === tab}
              onClick={() => {
                setTab(s.id);
                if (!open) onToggle();
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
        <CopyButton text={current.code} label="Copy code" className="primary small" />
      </header>

      {open && (
        <div className="code-body">
          <div className="code-install">
            <code>{current.install}</code>
            {current.install.startsWith('npm') && <CopyButton text={current.install} className="ghost small" />}
          </div>
          <pre className="code-block">
            <code>{current.code}</code>
          </pre>
          {current.note && <p className="hint code-note">{current.note}</p>}
        </div>
      )}
    </section>
  );
}
