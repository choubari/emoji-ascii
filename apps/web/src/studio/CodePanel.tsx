import { useMemo, useState } from 'react';
import { CopyButton, download } from '../ui';
import { snippets, type SnippetId } from './snippets';
import { isAnimated, isScene, type Studio } from './state';
import type { RenderState } from './useRender';

const fileName = (emoji: string) => [...emoji].map((c) => c.codePointAt(0)!.toString(16)).join('-');

export function CodePanel({ studio, state }: { studio: Studio; state: RenderState }) {
  const all = useMemo(() => snippets(studio), [studio]);
  const [tab, setTab] = useState<SnippetId>('react');
  const current = all.find((s) => s.id === tab) ?? all[0]!;
  const ready = state.status === 'ready' ? state.result : null;
  const animated = isAnimated(studio);
  const frames = ready ? JSON.stringify({ fps: ready.fps, frames: ready.text }) : '';

  return (
    <section className="code" aria-label="Use it">
      <header className="code-head">
        <div className="tabs" role="tablist" aria-label="Snippet language">
          {all.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === tab} onClick={() => setTab(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="code-out">
          {ready && !isScene(studio) && (
            <>
              <CopyButton text={animated ? frames : ready.text[0]!} label={animated ? 'Copy frames' : 'Copy art'} />
              <button
                type="button"
                className="btn"
                onClick={() =>
                  animated
                    ? download(`${fileName(studio.emoji)}.json`, frames, 'application/json')
                    : download(`${fileName(studio.emoji)}.txt`, `${ready.text[0]}\n`)
                }
              >
                Download
              </button>
            </>
          )}
        </div>
      </header>

      <div className="code-install">
        <code>{current.install}</code>
        {current.install.startsWith('npm') && <CopyButton text={current.install} className="ghost small" />}
        <CopyButton text={current.code} label="Copy code" className="primary small code-copy" />
      </div>
      <div className="code-block">
        <pre>
          <code>{current.code}</code>
        </pre>
      </div>
      {current.note && <p className="hint code-note">{current.note}</p>}
    </section>
  );
}
