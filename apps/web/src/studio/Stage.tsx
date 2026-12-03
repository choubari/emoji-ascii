import { EmojiAsciiError, emojiRequestUrl } from 'emoji-ascii';
import { mountEmojiScene, type Scene } from 'emoji-ascii/browser';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isAnimated, isScene, toOptions, type Studio } from './state';
import type { RenderState } from './useRender';

/** A glyph's advance as a fraction of the font size, measured in the real font. */
function useAdvance(box: React.RefObject<HTMLElement | null>) {
  const [advance, setAdvance] = useState(0.6);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const probe = document.createElement('pre');
      probe.className = 'art';
      probe.textContent = '0'.repeat(50);
      probe.style.cssText = 'position:absolute;visibility:hidden;font-size:100px';
      el.append(probe);
      const ratio = probe.getBoundingClientRect().width / 50 / 100;
      probe.remove();
      if (ratio > 0) setAdvance(ratio);
    };
    measure();
    document.fonts?.ready.then(measure);
  }, [box]);
  return advance;
}

/**
 * The largest font size at which `columns x rows` cells fit the box. Cells
 * are one advance wide and two advances tall (`line-height: 2ch`), so the
 * art keeps its exact proportions at every size.
 */
function useFit(box: React.RefObject<HTMLElement | null>, columns: number, rows: number) {
  const advance = useAdvance(box);
  const [size, setSize] = useState(10);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !columns || !rows) return;
    const measure = () => {
      const w = el.clientWidth - 32;
      const h = el.clientHeight - 32;
      setSize(Math.max(3, Math.min(w / (columns * advance), h / (rows * 2 * advance), 22)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [box, columns, rows, advance]);
  return size;
}

function Frames({ text, html, fps, playing }: { text: string[]; html: string[] | null; fps: number; playing: boolean }) {
  const pre = useRef<HTMLPreElement>(null);
  const frame = useRef(0);
  useEffect(() => {
    const el = pre.current!;
    const draw = (i: number) => {
      if (html) el.innerHTML = html[i]!;
      else el.textContent = text[i]!;
    };
    frame.current = Math.min(frame.current, text.length - 1);
    draw(frame.current);
    if (!playing || text.length < 2) return;
    let raf = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      carry += now - last;
      last = now;
      const step = 1000 / fps;
      if (carry >= step) {
        frame.current = (frame.current + Math.floor(carry / step)) % text.length;
        carry %= step;
        draw(frame.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, html, fps, playing]);
  return <pre ref={pre} className="art" aria-hidden />;
}

function SceneView({ studio }: { studio: Studio }) {
  const box = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const options = {
    ...toOptions(studio),
    emoji: studio.emoji,
    background: studio.background,
    scale: studio.scale,
  };
  const key = JSON.stringify(options);

  useEffect(() => {
    let cancelled = false;
    mountEmojiScene(box.current!, options).then(
      (s) => (cancelled ? s.destroy() : (scene.current = s)),
      (e) => !cancelled && setError(e),
    );
    return () => {
      cancelled = true;
      scene.current?.destroy();
      scene.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once; updates below
  }, []);

  useEffect(() => {
    setError(null);
    scene.current?.update(options).catch(setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- options serialized into key
  }, [key]);

  if (error) return <Problem error={error} emoji={studio.emoji} />;
  return <div ref={box} className="scene" style={studio.color.startsWith('#') ? { color: studio.color } : undefined} />;
}

function Problem({ error, emoji }: { error: Error; emoji: string }) {
  const code = error instanceof EmojiAsciiError ? error.code : 'LOAD_FAILED';
  if (code === 'UNSUPPORTED_EMOJI') {
    return (
      <div className="problem">
        <span className="problem-emoji">{emoji}</span>
        <h2>Not supported yet</h2>
        <p>
          There is no artwork for this emoji yet — usually because it is brand new. Ask for it and it will be added when
          Twemoji draws it.
        </p>
        <a className="btn primary" href={emojiRequestUrl(emoji)} target="_blank" rel="noreferrer">
          Request {emoji} on GitHub
        </a>
      </div>
    );
  }
  if (code === 'NOT_AN_EMOJI') {
    return (
      <div className="problem">
        <h2>That is not an emoji</h2>
        <p>emoji-ascii converts emoji only — not text, photos or SVG files. Pick one from the list.</p>
      </div>
    );
  }
  return (
    <div className="problem">
      <h2>Could not draw {emoji}</h2>
      <p>{error.message}</p>
      <p className="hint">The artwork comes from the jsDelivr CDN: check your connection or content blockers.</p>
    </div>
  );
}

export function Stage({
  studio,
  state,
  onChange,
}: {
  studio: Studio;
  state: RenderState;
  onChange: (patch: Partial<Studio>) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const ready = state.status === 'ready' ? state.result : null;
  const fontSize = useFit(box, ready?.columns ?? 0, ready?.rows ?? 0);
  const scene = isScene(studio);
  const tint = studio.color.startsWith('#') ? studio.color : undefined;

  return (
    <div className={`stage stage-${studio.stage}`}>
      <div className="stage-bar">
        <div className="stage-meta">
          {scene ? (
            <span>Live scene · resize the window to see it reflow</span>
          ) : ready ? (
            <>
              <span>
                {ready.columns} × {ready.rows}
              </span>
              {ready.text.length > 1 && (
                <span>
                  {ready.text.length} frames · {ready.fps} fps
                </span>
              )}
              {ready.partial ? (
                <span className="busy">Rendering {studio.frames} frames…</span>
              ) : (
                <span className={state.status === 'ready' && state.stale ? 'busy' : ''}>{Math.round(ready.ms)} ms</span>
              )}
            </>
          ) : state.status === 'loading' ? (
            <span className="busy">Drawing…</span>
          ) : null}
        </div>
        <div className="stage-actions">
          {isAnimated(studio) && !scene && (
            <button type="button" className="icon-btn" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? '❚❚' : '▶'}
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => onChange({ stage: studio.stage === 'dark' ? 'light' : 'dark' })}
            aria-label={`Preview on a ${studio.stage === 'dark' ? 'light' : 'dark'} background`}
            title="Toggle preview background"
          >
            {studio.stage === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </div>

      <div ref={box} className={`stage-canvas${state.status === 'ready' && state.stale ? ' stale' : ''}`}>
        {scene ? (
          <SceneView studio={studio} />
        ) : state.status === 'error' ? (
          <Problem error={state.error} emoji={studio.emoji} />
        ) : ready ? (
          <div style={{ fontSize, color: tint }}>
            <Frames text={ready.text} html={ready.html} fps={ready.fps} playing={playing} />
          </div>
        ) : (
          <div className="stage-loading" aria-hidden>
            {studio.emoji}
          </div>
        )}
      </div>
    </div>
  );
}
