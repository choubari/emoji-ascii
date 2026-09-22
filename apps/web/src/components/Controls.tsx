import { RAMPS } from '@choubari/emoji-ascii';
import { COLUMN_RANGE, DEFAULTS, type Settings } from '../settings';

/** Named tones offered next to the "original colors" option. */
const TONES = ['#e5e7eb', '#ff5c5c', '#ffb020', '#3ddc97', '#4aa8ff', '#c77dff'];

const RAMP_LABELS: Record<string, string> = {
  blocks: 'Blocks',
  standard: 'Standard',
  detailed: 'Detailed',
  minimal: 'Minimal',
  binary: 'Binary',
  dots: 'Dots',
};

function qualityLabel(columns: number) {
  if (columns <= 48) return 'Compact';
  if (columns <= 96) return 'More detail';
  return 'Detailed';
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

function Slider({ label, value, min, max, step, format, onChange }: SliderProps) {
  return (
    <label className="field">
      <span className="field-row">
        <span className="field-label">{label}</span>
        <span className="field-value">{format ? format(value) : value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export interface ControlsProps {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onReset: () => void;
}

export function Controls({ settings, onChange, onReset }: ControlsProps) {
  const fineTuned =
    settings.gamma !== DEFAULTS.gamma ||
    settings.contrast !== DEFAULTS.contrast ||
    settings.brightness !== DEFAULTS.brightness ||
    settings.alphaThreshold !== DEFAULTS.alphaThreshold ||
    settings.charAspect !== DEFAULTS.charAspect;

  return (
    <div className="controls">
      <section className="panel">
        <header className="panel-head">
          <h2>Quality</h2>
          <span className="accent">{qualityLabel(settings.columns)}</span>
        </header>
        <p className="panel-sub">
          <span>Detail and output size</span>
          <span>{settings.columns} columns</span>
        </p>
        <input
          type="range"
          aria-label="Columns"
          min={COLUMN_RANGE.min}
          max={COLUMN_RANGE.max}
          step={COLUMN_RANGE.step}
          value={settings.columns}
          onChange={(event) => onChange({ columns: Number(event.target.value) })}
        />
        <p className="scale">
          <span>Compact</span>
          <span>More detail</span>
          <span>Detailed</span>
        </p>
      </section>

      <section className="panel">
        <header className="panel-head">
          <h2>Characters</h2>
        </header>
        <div className="chips">
          {Object.keys(RAMPS).map((name) => (
            <button
              key={name}
              type="button"
              className="chip"
              aria-pressed={settings.ramp === name}
              onClick={() => onChange({ ramp: name })}
            >
              <span className="chip-name">{RAMP_LABELS[name] ?? name}</span>
              <span className="chip-sample">
                {RAMPS[name as keyof typeof RAMPS].slice(1, 6)}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <header className="panel-head">
          <h2>Color</h2>
        </header>
        <div className="chips">
          <button
            type="button"
            className="chip"
            aria-pressed={settings.color === 'none'}
            onClick={() => onChange({ color: 'none' })}
          >
            Monochrome
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={settings.color === 'original'}
            onClick={() => onChange({ color: 'original' })}
          >
            Original colors
          </button>
        </div>
        <div className="swatches">
          {TONES.map((tone) => (
            <button
              key={tone}
              type="button"
              className="swatch"
              style={{ background: tone }}
              aria-label={`Tint everything ${tone}`}
              aria-pressed={settings.color === tone}
              onClick={() => onChange({ color: tone })}
            />
          ))}
          <label className="swatch swatch-custom" title="Custom color">
            <input
              type="color"
              aria-label="Custom color"
              value={settings.color.startsWith('#') ? settings.color : '#ff5c5c'}
              onChange={(event) => onChange({ color: event.target.value })}
            />
          </label>
        </div>
      </section>

      <details className="panel" open={fineTuned}>
        <summary>
          <span>
            <strong>Fine tune</strong>
            <em>Exact values and specialist options</em>
          </span>
        </summary>

        <div className="fine">
          <label className="toggle">
            <input
              type="checkbox"
              checked={settings.invert}
              onChange={(event) => onChange({ invert: event.target.checked })}
            />
            <span>
              <strong>Invert</strong>
              <em>For dark text on a light background</em>
            </span>
          </label>

          <Slider
            label="Gamma"
            min={0.2}
            max={3}
            step={0.05}
            value={settings.gamma}
            format={(v) => v.toFixed(2)}
            onChange={(gamma) => onChange({ gamma })}
          />
          <Slider
            label="Contrast"
            min={0.2}
            max={3}
            step={0.05}
            value={settings.contrast}
            format={(v) => v.toFixed(2)}
            onChange={(contrast) => onChange({ contrast })}
          />
          <Slider
            label="Brightness"
            min={-0.5}
            max={0.5}
            step={0.01}
            value={settings.brightness}
            format={(v) => v.toFixed(2)}
            onChange={(brightness) => onChange({ brightness })}
          />
          <Slider
            label="Alpha cutoff"
            min={0}
            max={1}
            step={0.01}
            value={settings.alphaThreshold}
            format={(v) => v.toFixed(2)}
            onChange={(alphaThreshold) => onChange({ alphaThreshold })}
          />
          <Slider
            label="Character aspect"
            min={0.3}
            max={1.2}
            step={0.05}
            value={settings.charAspect}
            format={(v) => v.toFixed(2)}
            onChange={(charAspect) => onChange({ charAspect })}
          />

          <button type="button" className="ghost" onClick={onReset}>
            Reset to defaults
          </button>
        </div>
      </details>
    </div>
  );
}
