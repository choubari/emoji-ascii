import { useCallback, useEffect, useState } from 'react';
import { CodePanel } from './CodePanel';
import { Controls, type ControlsTab } from './Controls';
import { EmojiBrowser } from './EmojiBrowser';
import { Stage } from './Stage';
import { fromQuery, isAnimated, isScene, toOptions, toQuery, type Studio as State } from './state';
import { prewarm, useRender } from './useRender';

type Panel = 'emoji' | 'style' | 'motion' | 'code';
const PANELS: { id: Panel; label: string }[] = [
  { id: 'emoji', label: 'Emoji' },
  { id: 'style', label: 'Style' },
  { id: 'motion', label: 'Animation' },
  { id: 'code', label: 'Code' },
];

export function Studio() {
  const [studio, setStudio] = useState<State>(() => fromQuery(location.search));
  // On a phone only one panel shows under the preview; on wider screens all do.
  const [panel, setPanel] = useState<Panel>('emoji');
  const [codeOpen, setCodeOpen] = useState(true);
  const [tab, setTab] = useState<ControlsTab>('style');
  const update = useCallback((patch: Partial<State>) => setStudio((s) => ({ ...s, ...patch })), []);

  useEffect(() => {
    document.title = 'emoji-ascii — turn emoji into ASCII art';
    prewarm();
  }, []);

  // The URL is the state: every result is a shareable link. `replace`, so
  // dragging a slider does not flood the back button.
  useEffect(() => {
    history.replaceState(null, '', `${location.pathname}${toQuery(studio)}${location.hash}`);
  }, [studio]);

  // Scenes render on the main thread themselves; skip the worker for them.
  const render = useRender(studio.emoji, toOptions(studio), isAnimated(studio) && !isScene(studio));

  return (
    <div className="studio" data-panel={panel}>
      <aside className="pane pane-browser" aria-label="Choose an emoji">
        <EmojiBrowser selected={studio.emoji} onSelect={(emoji) => update({ emoji })} />
      </aside>
      <main className="pane-main">
        <Stage studio={studio} state={render} onChange={update} />
        <nav className="panel-switch segmented" aria-label="Panels">
          {PANELS.map((p) => (
            <button key={p.id} type="button" className="chip" aria-pressed={panel === p.id} onClick={() => {
                setPanel(p.id);
                if (p.id === 'style' || p.id === 'motion') setTab(p.id);
              }}>
              <span className="chip-label">{p.label}</span>
            </button>
          ))}
        </nav>
        <CodePanel studio={studio} open={codeOpen} onToggle={() => setCodeOpen((o) => !o)} />
      </main>
      <aside className="pane pane-controls" aria-label="Options">
        <Controls studio={studio} onChange={update} tab={tab} onTab={setTab} />
      </aside>
    </div>
  );
}
