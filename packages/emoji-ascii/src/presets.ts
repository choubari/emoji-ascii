import type { AsciiOptions } from './types.js';

/**
 * The single "quality" dial exposed in UIs: one step trades output size for
 * detail. Values are column counts, which is the only thing that really drives
 * both cost and fidelity.
 */
export const QUALITY_PRESETS = {
  compact: { columns: 32, ramp: 'minimal' },
  balanced: { columns: 64, ramp: 'standard' },
  detailed: { columns: 100, ramp: 'detailed' },
} as const satisfies Record<string, AsciiOptions>;

export type QualityPreset = keyof typeof QUALITY_PRESETS;

/** Resolve a preset name (or nothing) into options, with overrides applied last. */
export function withQuality(
  quality: QualityPreset = 'balanced',
  overrides: AsciiOptions = {},
): AsciiOptions {
  return { ...QUALITY_PRESETS[quality], ...overrides };
}
