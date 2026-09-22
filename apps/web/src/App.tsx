import { useCallback, useEffect, useState } from 'react';
import { useEmojiAscii } from '@choubari/emoji-ascii-react';
import { Controls } from './components/Controls';
import { EmojiPicker } from './components/EmojiPicker';
import { Output } from './components/Output';
import { DEFAULTS, fromSearchParams, toAsciiOptions, toSearchParams, type Settings } from './settings';

export function App() {
  const [settings, setSettings] = useState<Settings>(() =>
    fromSearchParams(window.location.search),
  );

  const update = useCallback(
    (patch: Partial<Settings>) => setSettings((current) => ({ ...current, ...patch })),
    [],
  );
  const reset = useCallback(
    () => setSettings((current) => ({ ...DEFAULTS, emoji: current.emoji })),
    [],
  );

  // Keep the URL in step so any result can be linked or bookmarked. `replace`
  // rather than `push`, so dragging a slider does not fill the back button.
  useEffect(() => {
    const query = toSearchParams(settings);
    window.history.replaceState(null, '', `${window.location.pathname}${query}`);
  }, [settings]);

  // Back/forward still work, since the state lives entirely in the URL.
  useEffect(() => {
    const onPopState = () => setSettings(fromSearchParams(window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const { art, error } = useEmojiAscii(settings.emoji, toAsciiOptions(settings));

  return (
    <div className="app">
      <header className="masthead">
        <h1>
          emoji <span className="arrow">-&gt;</span> ascii
        </h1>
        <p>
          Search an emoji, tune the output, copy the art. Every result is also a{' '}
          <a href="https://github.com/choubari/emoji-ascii">library call</a> — the
          page is just the demo.
        </p>
      </header>

      <main className="layout">
        <section className="column column-pick" aria-label="Choose an emoji">
          <EmojiPicker selected={settings.emoji} onSelect={(emoji) => update({ emoji })} />
        </section>

        <section className="column column-art" aria-label="Result">
          <Output emoji={settings.emoji} art={art} error={error} />
        </section>

        <section className="column column-tune" aria-label="Options">
          <Controls settings={settings} onChange={update} onReset={reset} />
        </section>
      </main>

      <footer className="colophon">
        <code>
          rasterToAscii(await rasterizeEmoji({JSON.stringify(settings.emoji)}), {'{ '}
          columns: {settings.columns}, ramp: {JSON.stringify(settings.ramp)}
          {' }'})
        </code>
        <p>
          Artwork from <a href="https://github.com/jdecked/twemoji">Twemoji</a>, CC-BY 4.0.
        </p>
      </footer>
    </div>
  );
}
