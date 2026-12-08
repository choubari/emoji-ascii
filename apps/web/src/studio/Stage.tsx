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

/**
 * Characters outside ASCII (braille, block elements, dots) often come from a
 * fallback font whose glyphs are wider or narrower than the monospace font's.
 * Measure one and return the horizontal scale that restores a 1:2 cell.
 */
function useGlyphScale(sample: string | null) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    if (!sample) return setScale(1);
    const measure = () => {
      const probe = document.createElement('pre');
      probe.className = 'art';
      probe.style.cssText = 'position:absolute;visibility:hidden;font-size:100px';
      document.body.append(probe);
      probe.textContent = '0'.repeat(20);
      const ascii = probe.getBoundingClientRect().width;
      probe.textContent = sample.repeat(20);
      const glyph = probe.getBoundingClientRect().width;
      probe.remove();
      setScale(glyph > 0 ? ascii / glyph : 1);
    };
    measure();
    document.fonts?.ready.then(measure);
  }, [sample]);
  return scale;
}

/** A character that represents the mode's glyphs, if they are not ASCII. */
function sampleGlyph(studio: { mode: string; ramp: string }): string | null {
  if (studio.mode === 'braille') return '⣿';
  if (studio.mode === 'quadrants') return '█';
  const ramp = [...studio.ramp].find((c) => c.charCodeAt(0) > 126);
  return studio.mode === 'ramp' || studio.mode === 'shape' ? (ramp ?? null) : null;
}

function Frames({
  text,
  html,
  fps,
  playing,
  columns,
  rows,
}: {
  text: string[];
  html: string[] | null;
  fps: number;
  playing: boolean;
  columns: number;
  rows: number;
}) {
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
  // A fixed width: colored and plain output differ in trailing spaces, and the
  // emoji must not move when you switch between them.
  return <pre ref={pre} className="art" style={{ width: `${columns}ch`, height: `${rows * 2}ch` }} aria-hidden />;
}

const download = (name: string, body: string, type: string) => {
  const url = URL.createObjectURL(new Blob([body], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

const Icon = {
  copy: (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <rect x="5" y="5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M11 3.5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
  download: (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <path d="M8 2v8m0 0L4.5 6.5M8 10l3.5-3.5M2.5 13.5h11" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  pause: (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <rect x="4" y="3" width="3" height="10" rx="0.5" fill="currentColor" />
      <rect x="9" y="3" width="3" height="10" rx="0.5" fill="currentColor" />
    </svg>
  ),
  stop: (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <rect x="3.5" y="3.5" width="9" height="9" rx="1" fill="currentColor" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M5 3l8 5-8 5z" fill="currentColor" />
    </svg>
  ),
  sun: (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M3 13l1.4-1.4M11.6 4.4L13 3" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  moon: (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
};

const fileName = (emoji: string) => [...emoji].map((c) => c.codePointAt(0)!.toString(16)).join('-');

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
  return <div ref={box} className="scene" />;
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
  const [copied, setCopied] = useState(false);
  const ready = state.status === 'ready' ? state.result : null;
  const fontSize = useFit(box, ready?.columns ?? 0, ready?.rows ?? 0);
  const scaleX = useGlyphScale(ready ? sampleGlyph(ready) : null);
  const scene = isScene(studio);
  const animated = isAnimated(studio);
  const tint = studio.color.startsWith('#') ? studio.color : undefined;
  const light = studio.stage === 'light';

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);

  const frames = ready ? JSON.stringify({ fps: ready.fps, columns: ready.columns, rows: ready.rows, frames: ready.text }) : '';
  const copy = async () => {
    if (!ready) return;
    try {
      await navigator.clipboard.writeText(animated ? frames : ready.text[0]!);
      setCopied(true);
    } catch {
      /* Clipboard blocked: nothing to undo. */
    }
  };

  return (
    <div className={`stage stage-${studio.stage}`} style={tint ? ({ '--art-color': tint } as React.CSSProperties) : undefined}>
      <div className="stage-bar">
        <div className="stage-meta">
          {scene ? (
            <span>Live background · move your pointer over it</span>
          ) : ready ? (
            <>
              <span>
                {ready.columns} × {ready.rows}
              </span>
              {ready.partial ? (
                <span className="busy">Animating…</span>
              ) : (
                ready.text.length > 1 && (
                  <span>
                    {ready.text.length} frames · {ready.fps} fps
                  </span>
                )
              )}
            </>
          ) : state.status === 'loading' ? (
            <span className="busy">Drawing…</span>
          ) : null}
        </div>
        <div className="stage-actions">
          {(animated || scene) && (
            <button
              type="button"
              className="btn small stage-stop"
              onClick={() => onChange({ effects: [], background: [] })}
              title="Remove every movement, effect and background"
            >
              {Icon.stop}
              Stop animation
            </button>
          )}
          {animated && !scene && (
            <button type="button" className="icon-btn" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'}>
              {playing ? Icon.pause : Icon.play}
            </button>
          )}
          {!scene && (
            <>
              <button type="button" className="icon-btn" onClick={copy} disabled={!ready} aria-label={animated ? 'Copy frames as JSON' : 'Copy the art'} title={animated ? 'Copy frames (JSON)' : 'Copy the art'}>
                {copied ? Icon.check : Icon.copy}
              </button>
              <button
                type="button"
                className="icon-btn"
                disabled={!ready}
                aria-label="Download"
                title={animated ? 'Download frames (.json)' : 'Download (.txt)'}
                onClick={() =>
                  ready &&
                  (animated
                    ? download(`${fileName(studio.emoji)}.json`, frames, 'application/json')
                    : download(`${fileName(studio.emoji)}.txt`, `${ready.text[0]}\n`, 'text/plain'))
                }
              >
                {Icon.download}
              </button>
            </>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => onChange({ stage: light ? 'dark' : 'light' })}
            aria-label={light ? 'Dark background' : 'Light background'}
            title={light ? 'Dark background' : 'Light background'}
          >
            {light ? Icon.moon : Icon.sun}
          </button>
          <span role="status" aria-live="polite" className="sr-only">
            {copied ? 'Copied' : ''}
          </span>
        </div>
      </div>

      <div ref={box} className={`stage-canvas${state.status === 'ready' && state.stale ? ' stale' : ''}`}>
        {scene ? (
          <SceneView studio={studio} />
        ) : state.status === 'error' ? (
          <Problem error={state.error} emoji={studio.emoji} />
        ) : ready ? (
          <div style={{ fontSize, transform: scaleX !== 1 ? `scaleX(${scaleX})` : undefined }}>
            <Frames text={ready.text} html={ready.html} fps={ready.fps} playing={playing} columns={ready.columns} rows={ready.rows} />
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
