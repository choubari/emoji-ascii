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

export function Controls({ studio: s, onChange }: { studio: Studio; onChange: (patch: Partial<Studio>) => void }) {
  const movement = s.effects.find((e) => MOVEMENTS.includes(e)) ?? 'none';
  const extras = s.effects.filter((e) => EXTRAS.includes(e));
  const animated = s.effects.length > 0;
  // A color from the picker, not one of the swatches: the picker shows it as selected.
  const customColor = s.color.startsWith('#') && !SWATCHES.includes(s.color);

  return (
    <div className="controls">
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
        {s.color === 'original' && (
          <Slider label="Saturation" hint="How vivid the emoji's colors are." min={0} max={2} step={0.05} value={s.saturation} format={f2} onChange={(saturation) => onChange({ saturation })} />
        )}
      </Section>

      <Section
        group="motion"
        title="Movement"
        aside={animated ? <button type="button" className="link-btn" onClick={() => onChange({ effects: [] })}>Stop all</button> : undefined}
      >
        <Chips
          label="Movement"
          options={[{ value: 'none', label: 'None' }, ...MOVEMENTS.map((e) => ({ value: e, label: capital(e), title: EFFECT_INFO[e].replace(/`/g, '') }))]}
          value={movement}
          onChange={(m) => onChange({ effects: [...(m === 'none' ? [] : [m as Effect]), ...extras] })}
        />
        <p className="sublabel">Extras, on top</p>
        <Chips
          label="Extras"
          options={EXTRAS.map((e) => ({ value: e, label: capital(e), title: EFFECT_INFO[e].replace(/`/g, '') }))}
          value={extras}
          onChange={(e) => onChange({ effects: [...(movement === 'none' ? [] : [movement]), ...toggle(extras, e)] })}
        />
        {animated && (
          <>
            <Slider label="Strength" min={0.2} max={2} step={0.05} value={s.intensity} format={f2} onChange={(intensity) => onChange({ intensity })} />
            <Slider label="Speed" hint="Frames per second." min={6} max={40} step={1} value={s.fps} format={(v) => `${v} fps`} onChange={(fps) => onChange({ fps })} />
            <Slider label="Loop length" min={16} max={96} step={4} value={s.frames} format={(v) => `${v} frames`} onChange={(frames) => onChange({ frames })} />
            {(movement === 'fly' || extras.includes('trail')) && (
              <Slider label="Direction" hint="0° is right, 90° is up." min={-180} max={180} step={5} value={s.direction} format={(v) => `${v}°`} onChange={(direction) => onChange({ direction })} />
            )}
          </>
        )}
      </Section>

      <Section
        group="motion"
        title="Background"
        aside={s.background.length ? <button type="button" className="link-btn" onClick={() => onChange({ background: [] })}>Remove</button> : undefined}
      >
        <p className="hint">A live layer behind the emoji that fills the whole preview, like a website hero.</p>
        <Chips label="Background" options={BACKGROUNDS} value={s.background} onChange={(b) => onChange({ background: toggle(s.background, b) })} />
        {s.background.length > 0 && (
          <Slider label="Emoji size" min={0.3} max={1.1} step={0.05} value={s.scale} format={(v) => `${Math.round(v * 100)}%`} onChange={(scale) => onChange({ scale })} />
        )}
      </Section>
    </div>
  );
}
