import { useEffect, useId, useState, type ReactNode } from 'react';

export function Section({
  title,
  aside,
  group,
  children,
}: {
  title: string;
  aside?: ReactNode;
  /** Which mobile panel the section belongs to. */
  group?: 'style' | 'motion';
  children: ReactNode;
}) {
  return (
    <section className="section" data-group={group}>
      <header className="section-head">
        <h3>{title}</h3>
        {aside}
      </header>
      {children}
    </section>
  );
}

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
  hint?: string;
  onChange: (value: number) => void;
}

export function Slider({ label, value, min, max, step, format, hint, onChange }: SliderProps) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="slider">
      <label htmlFor={id} className="slider-row">
        <span className="slider-label">{label}</span>
        <output htmlFor={id} className="slider-value">
          {format ? format(value) : value}
        </output>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--pct': `${pct}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
    </div>
  );
}

export interface ChipOption<T extends string> {
  value: T;
  label: string;
  sample?: string;
  title?: string;
}

/** A row of toggle buttons: single choice, or several with `multiple`. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
  segmented = false,
}: {
  options: ChipOption<T>[];
  value: T | T[];
  onChange: (value: T) => void;
  label: string;
  /** One row of equal options, like a segmented control. */
  segmented?: boolean;
}) {
  const selected = Array.isArray(value) ? value : [value];
  return (
    <div className={segmented ? 'segmented' : 'chips'} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="chip"
          title={o.title}
          aria-pressed={selected.includes(o.value)}
          onClick={() => onChange(o.value)}
        >
          <span className="chip-label">{o.label}</span>
          {o.sample && <span className="chip-sample">{o.sample}</span>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden />
      <span className="toggle-text">
        <strong>{label}</strong>
        {hint && <em>{hint}</em>}
      </span>
    </label>
  );
}

type CopyState = 'idle' | 'copied' | 'failed';

export function useCopy() {
  const [state, setState] = useState<CopyState>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const t = setTimeout(() => setState('idle'), 1600);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      // Clipboard access can be blocked (iframes, permissions): say so.
      setState('failed');
    }
  };
  return { state, copy };
}

export function CopyButton({ text, label = 'Copy', className = '' }: { text: string; label?: string; className?: string }) {
  const { state, copy } = useCopy();
  return (
    <>
      <button type="button" className={`btn ${className}`} onClick={() => copy(text)}>
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy blocked' : label}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {state === 'copied' ? 'Copied to the clipboard' : ''}
      </span>
    </>
  );
}

export function download(filename: string, body: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([body], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
