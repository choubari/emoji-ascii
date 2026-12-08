import { CHARSETS, EFFECT_INFO, RAMPS, type Effect, type RenderMode } from 'emoji-ascii';
import type { Background } from 'emoji-ascii/browser';
import { Chips, Section, Slider } from '../ui';
import { DEFAULTS, type Studio } from './state';

/** One-click starting points. Each keeps the emoji, color and background you picked. */
export const LOOKS: { id: string; label: string; patch: Partial<Studio> }[] = [
  { id: 'clean', label: 'Clean', patch: {} },
  {
    id: 'hero',
    label: 'Hero',
    patch: { effects: ['fly', 'trail'], background: ['stars', 'ripple'], ramp: 'soft', scale: 0.85 },
  },
  { id: 'outline', label: 'Outline', patch: { fill: 0, edges: 1, charset: 'lines', depth: 0, columns: 80 } },
  { id: 'braille', label: 'Braille', patch: { mode: 'braille', columns: 80 } },
  { id: 'blocks', label: 'Blocks', patch: { mode: 'quadrants', columns: 56 } },
  { id: 'classic', label: 'Classic', patch: { mode: 'ramp', ramp: 'detailed', dither: 'floyd-steinberg', columns: 80 } },
  { id: 'poster', label: 'Poster', patch: { fill: 0.95, edges: 0.6, ramp: 'minimal', depth: 0.7, detail: 1.2 } },
];

/** Reset every option a look might set, then apply it: looks never stack. */
export function applyLook(current: Studio, patch: Partial<Studio>): Studio {
  return { ...DEFAULTS, emoji: current.emoji, color: current.color, stage: current.stage, ...patch };
}

const MODES: { value: RenderMode; label: string; sample: string; title: string }[] = [
  { value: 'shape', label: 'Shape', sample: '/_\\|', title: 'Characters chosen to follow the outlines' },
  { value: 'ramp', label: 'Ramp', sample: '.:+#@', title: 'Characters chosen by brightness' },
  { value: 'braille', label: 'Braille', sample: '⣿⡇⠶', title: '2×4 dots per character: the most detail' },
  { value: 'quadrants', label: 'Blocks', sample: '▛▟▚', title: '2×2 blocks per character' },
];

/** Movements: the emoji itself moves. Only one at a time reads clearly. */
const MOVEMENTS: Effect[] = ['float', 'bounce', 'pulse', 'spin', 'wobble', 'sway', 'wave', 'fly'];
/** Extras: layered on top of any movement, or none. */
const EXTRAS: Effect[] = ['shimmer', 'sparkle', 'trail', 'stars', 'glitch', 'scan', 'reveal'];

const SWATCHES = ['#4d7cff', '#ff5a5f', '#2bd4a4', '#c58bff', '#ffd166', '#e8eaf0'];

const BACKGROUNDS: { value: Background; label: string; title: string }[] = [
  { value: 'stars', label: 'Stars', title: 'A twinkling starfield' },
  { value: 'waves', label: 'Waves', title: 'Slow drifting bands' },
  { value: 'ripple', label: 'Ripple', title: 'Rings out from your pointer: move it over the preview' },
];

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const f2 = (v: number) => v.toFixed(2);
const toggle = <T,>(list: T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
const NONE = { value: 'none', label: 'None' } as const;

/** WCAG relative luminance of a #rrggbb color. */
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/**
 * Every choice row in the Animation tab works the same way: a None chip,
 * and clicking a selected chip unselects it.
 */
function pick<T extends string>(list: T[], value: string, multiple: boolean): T[] {
  if (value === 'none') return [];
  if (multiple) return toggle(list, value as T);
  return list.includes(value as T) ? [] : [value as T];
}

export type ControlsTab = 'style' | 'motion';

export function Controls({
  studio: s,
  onChange,
  tab,
  onTab,
}: {
  studio: Studio;
  onChange: (patch: Partial<Studio>) => void;
  tab: ControlsTab;
  onTab: (tab: ControlsTab) => void;
}) {
  const movements = s.effects.filter((e) => MOVEMENTS.includes(e)).slice(0, 1);
  const extras = s.effects.filter((e) => EXTRAS.includes(e));
  const animated = s.effects.length > 0;
  const moving = animated || s.background.length > 0;
  // A color from the picker, not one of the swatches: the picker shows it as selected.
  const customColor = s.color.startsWith('#') && !SWATCHES.includes(s.color);

  return (
    <div className="controls">
      <div className="controls-tabs segmented" role="tablist" aria-label="Options">
        <button type="button" role="tab" className="chip" aria-selected={tab === 'style'} aria-pressed={tab === 'style'} onClick={() => onTab('style')}>
          <span className="chip-label">Style</span>
        </button>
        <button type="button" role="tab" className="chip" aria-selected={tab === 'motion'} aria-pressed={tab === 'motion'} onClick={() => onTab('motion')}>
          <span className="chip-label">Animation</span>
          {moving && <span className="tab-dot" aria-label="(on)" />}
        </button>
      </div>

      {tab === 'style' && (
      <>
      <Section group="style" title="Look">
        <Chips
          label="Look"
          options={LOOKS.map((l) => ({ value: l.id, label: l.label }))}
          value={[]}
          onChange={(id) => onChange(applyLook(s, LOOKS.find((l) => l.id === id)!.patch))}
        />
      </Section>

      <Section group="style" title="Resolution">
        <Slider
          label="Characters across"
          hint="More characters: a bigger, more detailed drawing."
          min={16}
          max={160}
          step={2}
          value={s.columns}
          onChange={(columns) => onChange({ columns })}
        />
      </Section>

      <Section group="style" title="Characters">
        <Chips segmented label="Render mode" options={MODES} value={s.mode} onChange={(mode) => onChange({ mode })} />
        {s.mode === 'shape' && (
          <>
            <p className="sublabel">Characters for outlines</p>
            <Chips
              label="Character set"
              options={Object.entries(CHARSETS).map(([name, chars]) => ({ value: name, label: capital(name), sample: chars.slice(1, 7) }))}
              value={s.charset}
              onChange={(charset) => onChange({ charset })}
            />
          </>
        )}
        {(s.mode === 'shape' || s.mode === 'ramp') && (
          <>
            <p className="sublabel">{s.mode === 'shape' ? 'Characters for flat areas' : 'Characters, light to dense'}</p>
            <Chips
              label="Ramp"
              options={Object.entries(RAMPS).map(([name, chars]) => ({ value: name, label: capital(name), sample: [...chars].slice(1, 6).join('') }))}
              value={s.ramp}
              onChange={(ramp) => onChange({ ramp })}
            />
          </>
        )}
        {s.mode !== 'shape' && (
          <div className="field">
            <span className="sublabel">Dithering</span>
            <Chips
              segmented
              label="Dithering"
              options={[
                { value: 'none', label: s.mode === 'braille' ? 'Auto' : 'None' },
                { value: 'floyd-steinberg', label: 'Floyd' },
                { value: 'atkinson', label: 'Atkinson' },
                { value: 'ordered', label: 'Ordered' },
              ]}
              value={s.dither}
              onChange={(dither) => onChange({ dither })}
            />
          </div>
        )}
      </Section>

      <Section group="style" title="Drawing">
        <Slider label="Fill" hint="How much of the inside is shaded. 0 draws outlines only." min={0} max={1} step={0.05} value={s.fill} format={f2} onChange={(fill) => onChange({ fill })} />
        <Slider label="Outline" hint="How strongly edges are traced." min={0} max={1} step={0.05} value={s.edges} format={f2} onChange={(edges) => onChange({ edges })} />
        <Slider label="Detail" hint="Brings out small features, like eyes and mouths." min={0} max={2} step={0.05} value={s.detail} format={f2} onChange={(detail) => onChange({ detail })} />
        <Slider label="Depth" hint="3D shading, lit from the top left." min={0} max={1} step={0.05} value={s.depth} format={f2} onChange={(depth) => onChange({ depth })} />
        {s.mode === 'shape' && (
          <Slider label="Sharpness" hint="Crisper strokes, or softer texture." min={1} max={4} step={0.1} value={s.sharpness} format={(v) => v.toFixed(1)} onChange={(sharpness) => onChange({ sharpness })} />
        )}
        <Slider label="Rotate" min={-180} max={180} step={5} value={s.rotate} format={(v) => `${v}°`} onChange={(rotate) => onChange({ rotate })} />
      </Section>

      <Section group="style" title="Color">
        <div className="swatches">
          <button
            type="button"
            className="swatch swatch-original"
            aria-label="The emoji's own colors"
            title="The emoji's own colors"
            aria-pressed={s.color === 'original'}
            onClick={() => onChange({ color: 'original' })}
          >
            <span aria-hidden>{s.emoji}</span>
          </button>
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              className="swatch"
              style={{ background: c }}
              aria-label={`One color: ${c}`}
              title={c}
              aria-pressed={s.color === c}
              onClick={() => onChange({ color: c })}
            />
          ))}
          <label
            className="swatch swatch-custom"
            title="Pick any color"
            data-selected={customColor ? 'true' : undefined}
            style={customColor ? { background: s.color } : undefined}
          >
            <input
              type="color"
              aria-label="Pick any color"
              value={s.color.startsWith('#') ? s.color : '#4d7cff'}
              onChange={(e) => onChange({ color: e.target.value })}
            />
          </label>
        </div>
        <p className="hint">The emoji swatch keeps its own colors; the others draw it in one color.</p>
        {s.stage === 'light' && /^#[0-9a-f]{6}$/i.test(s.color) && luminance(s.color) > 0.45 && (
          <p className="hint warn">This color is too pale to read on a light background.</p>
        )}
      </Section>

      </>
      )}

      {tab === 'motion' && (
      <>
      <Section group="motion" title="Movement">
        <p className="hint">The emoji itself moves. One at a time.</p>
        <Chips
          label="Movement"
          options={[NONE, ...MOVEMENTS.map((e) => ({ value: e, label: capital(e), title: EFFECT_INFO[e].replace(/`/g, '') }))]}
          value={movements.length ? movements : ['none']}
          onChange={(m) => onChange({ effects: [...pick(movements, m, false), ...extras] })}
        />
      </Section>

      <Section group="motion" title="Extras">
        <p className="hint">Effects on top of the movement. Combine any.</p>
        <Chips
          label="Extras"
          options={[NONE, ...EXTRAS.map((e) => ({ value: e, label: capital(e), title: EFFECT_INFO[e].replace(/`/g, '') }))]}
          value={extras.length ? extras : ['none']}
          onChange={(e) => onChange({ effects: [...movements, ...pick(extras, e, true)] })}
        />
      </Section>

      {animated && (
        <Section group="motion" title="Timing">
          <>
            <Slider label="Strength" min={0.2} max={2} step={0.05} value={s.intensity} format={f2} onChange={(intensity) => onChange({ intensity })} />
            <Slider label="Speed" hint="Frames per second." min={6} max={40} step={1} value={s.fps} format={(v) => `${v} fps`} onChange={(fps) => onChange({ fps })} />
            <Slider label="Loop length" min={16} max={96} step={4} value={s.frames} format={(v) => `${v} frames`} onChange={(frames) => onChange({ frames })} />
            {(movements.includes('fly') || extras.includes('trail')) && (
              <Slider label="Direction" hint="0° is right, 90° is up." min={-180} max={180} step={5} value={s.direction} format={(v) => `${v}°`} onChange={(direction) => onChange({ direction })} />
            )}
          </>
        </Section>
      )}

      <Section group="motion" title="Background">
        <p className="hint">A live layer behind the emoji that fills the whole preview, like a website hero. Combine any.</p>
        <Chips
          label="Background"
          options={[NONE, ...BACKGROUNDS]}
          value={s.background.length ? s.background : ['none']}
          onChange={(b) => onChange({ background: pick(s.background, b, true) })}
        />
        {s.background.length > 0 && (
          <Slider label="Emoji size" min={0.3} max={1.1} step={0.05} value={s.scale} format={(v) => `${Math.round(v * 100)}%`} onChange={(scale) => onChange({ scale })} />
        )}
      </Section>
      </>
      )}
    </div>
  );
}
