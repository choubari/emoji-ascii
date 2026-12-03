import { CHARSETS, EFFECT_INFO, EFFECTS, RAMPS, type Effect, type RenderMode } from 'emoji-ascii';
import type { Background } from 'emoji-ascii/browser';
import { Chips, Section, Slider, Toggle } from '../ui';
import { DEFAULTS, type Studio } from './state';

/** One-click starting points. Each keeps the emoji and color you picked. */
export const LOOKS: { id: string; label: string; patch: Partial<Studio> }[] = [
  { id: 'clean', label: 'Clean', patch: {} },
  {
    id: 'hero',
    label: 'Hero',
    patch: { effects: ['fly', 'trail'], background: ['stars', 'waves', 'ripple'], ramp: 'soft', scale: 0.85 },
  },
  { id: 'outline', label: 'Outline', patch: { fill: 0, edges: 1, charset: 'lines', depth: 0 } },
  { id: 'braille', label: 'Braille', patch: { mode: 'braille', columns: 80 } },
  { id: 'blocks', label: 'Blocks', patch: { mode: 'quadrants', columns: 56 } },
  { id: 'classic', label: 'Classic', patch: { mode: 'ramp', ramp: 'detailed', dither: 'floyd-steinberg', columns: 80 } },
  { id: 'poster', label: 'Poster', patch: { fill: 0.95, edges: 0.6, ramp: 'minimal', depth: 0.7, detail: 1.2 } },
];

/** Reset every option a look might set, then apply it: looks never stack. */
export function applyLook(current: Studio, patch: Partial<Studio>): Studio {
  return {
    ...DEFAULTS,
    emoji: current.emoji,
    color: current.color,
    stage: current.stage,
    invert: current.invert,
    ...patch,
  };
}

const MODES: { value: RenderMode; label: string; sample: string; title: string }[] = [
  { value: 'shape', label: 'Shape', sample: '/_\\|', title: 'Glyphs matched to contours' },
  { value: 'ramp', label: 'Ramp', sample: '.:+#@', title: 'Classic brightness lookup' },
  { value: 'braille', label: 'Braille', sample: '⣿⡇⠶', title: '2×4 dots per character' },
  { value: 'quadrants', label: 'Blocks', sample: '▛▟▚', title: '2×2 blocks per character' },
];

const SWATCHES = ['#4d7cff', '#ff5a5f', '#2bd4a4', '#c58bff', '#ffd166', '#e8eaf0'];

const BACKGROUNDS: { value: Background; label: string; title: string }[] = [
  { value: 'stars', label: 'Stars', title: 'A twinkling starfield' },
  { value: 'waves', label: 'Waves', title: 'Slow ambient ripples' },
  { value: 'ripple', label: 'Ripple', title: 'Rings out from the pointer' },
];

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const f2 = (v: number) => v.toFixed(2);

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function Controls({ studio, onChange }: { studio: Studio; onChange: (patch: Partial<Studio>) => void }) {
  const s = studio;
  const motion = s.effects.length > 0;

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

      <Section group="style" title="Size">
        <Slider label="Columns" min={16} max={160} step={2} value={s.columns} onChange={(columns) => onChange({ columns })} />
      </Section>

      <Section group="style" title="Characters">
        <Chips
          segmented
          label="Render mode"
          options={MODES}
          value={s.mode}
          onChange={(mode) => onChange({ mode })}
        />
        {s.mode === 'shape' && (
          <>
            <p className="sublabel">Strokes and edges</p>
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
            <p className="sublabel">{s.mode === 'shape' ? 'Shading for flat areas' : 'Ramp, light to dense'}</p>
            <Chips
              label="Ramp"
              options={Object.entries(RAMPS).map(([name, chars]) => ({ value: name, label: capital(name), sample: [...chars].slice(1, 6).join('') }))}
              value={s.ramp}
              onChange={(ramp) => onChange({ ramp })}
            />
          </>
        )}
      </Section>

      <Section group="style" title="Drawing">
        <Slider label="Fill" hint="How much shading is drawn. 0 is outline only." min={0} max={1} step={0.05} value={s.fill} format={f2} onChange={(fill) => onChange({ fill })} />
        <Slider label="Outline" min={0} max={1} step={0.05} value={s.edges} format={f2} onChange={(edges) => onChange({ edges })} />
        <Slider label="Detail" min={0} max={2} step={0.05} value={s.detail} format={f2} onChange={(detail) => onChange({ detail })} />
        <Slider label="Depth" min={0} max={1} step={0.05} value={s.depth} format={f2} onChange={(depth) => onChange({ depth })} />
        {s.mode === 'shape' && (
          <Slider label="Sharpness" min={1} max={4} step={0.1} value={s.sharpness} format={(v) => v.toFixed(1)} onChange={(sharpness) => onChange({ sharpness })} />
        )}
        <Slider label="Rotate" min={-180} max={180} step={5} value={s.rotate} format={(v) => `${v}°`} onChange={(rotate) => onChange({ rotate })} />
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

      <Section group="style" title="Color">
        <Chips
          segmented
          label="Color"
          options={[
            { value: 'original', label: 'Original' },
            { value: 'none', label: 'Text color' },
          ]}
          value={s.color.startsWith('#') ? [] : (s.color as 'original' | 'none')}
          onChange={(color) => onChange({ color })}
        />
        <div className="swatches">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              className="swatch"
              style={{ background: c }}
              aria-label={`Tint ${c}`}
              aria-pressed={s.color === c}
              onClick={() => onChange({ color: c })}
            />
          ))}
          <label className="swatch swatch-custom" title="Custom color">
            <input
              type="color"
              aria-label="Custom color"
              value={s.color.startsWith('#') ? s.color : '#4d7cff'}
              onChange={(e) => onChange({ color: e.target.value })}
            />
          </label>
        </div>
        <Toggle
          label="Invert"
          hint="Dense glyphs for dark pixels — for light backgrounds"
          checked={s.invert}
          onChange={(invert) => onChange({ invert, stage: invert ? 'light' : 'dark' })}
        />
      </Section>

      <Section group="motion" title="Motion" aside={motion ? <button type="button" className="link-btn" onClick={() => onChange({ effects: [] })}>Clear</button> : undefined}>
        <Chips
          label="Effects"
          options={EFFECTS.map((e) => ({ value: e, label: capital(e), title: EFFECT_INFO[e].replace(/`/g, '') }))}
          value={s.effects}
          onChange={(e: Effect) => onChange({ effects: toggle(s.effects, e) })}
        />
        {motion && (
          <>
            <Slider label="Intensity" min={0.2} max={2} step={0.05} value={s.intensity} format={f2} onChange={(intensity) => onChange({ intensity })} />
            <Slider label="Speed" min={6} max={60} step={1} value={s.fps} format={(v) => `${v} fps`} onChange={(fps) => onChange({ fps })} />
            <Slider label="Loop length" min={12} max={120} step={4} value={s.frames} format={(v) => `${v} frames`} onChange={(frames) => onChange({ frames })} />
            {(s.effects.includes('fly') || s.effects.includes('trail')) && (
              <Slider label="Direction" hint="0° is right, 90° is up" min={-180} max={180} step={5} value={s.direction} format={(v) => `${v}°`} onChange={(direction) => onChange({ direction })} />
            )}
          </>
        )}
      </Section>

      <Section group="motion" title="Scene" aside={s.background.length ? <button type="button" className="link-btn" onClick={() => onChange({ background: [] })}>Clear</button> : undefined}>
        <p className="hint">A live background that fills its box and follows the pointer, like a hero section.</p>
        <Chips
          label="Background"
          options={BACKGROUNDS}
          value={s.background}
          onChange={(b) => onChange({ background: toggle(s.background, b) })}
        />
        {s.background.length > 0 && (
          <Slider label="Emoji size" min={0.3} max={1.1} step={0.05} value={s.scale} format={(v) => `${Math.round(v * 100)}%`} onChange={(scale) => onChange({ scale })} />
        )}
      </Section>
    </div>
  );
}
