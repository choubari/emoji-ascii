// The emoji API: what most people need.
export { emojiToAnimation, emojiToAscii } from './convert.js';
export type { EmojiAnimationOptions, EmojiAsciiOptions } from './convert.js';
export { loadEmoji } from './load.js';
export type { LoadOptions } from './load.js';
export { assertEmoji, EmojiAsciiError, emojiRequestUrl, isEmoji, REPOSITORY_URL } from './emoji.js';
export type { EmojiErrorCode } from './emoji.js';

// Rendering and output.
export { prepareField, rasterToAscii, renderField, resolveOptions, rowsForColumns } from './ascii.js';
export type { DensityModifier, ResolvedOptions } from './ascii.js';
export type { Field } from './field.js';
export { QUALITY_PRESETS, withQuality } from './presets.js';
export type { QualityPreset } from './presets.js';
export { CHARSETS, RAMPS, resolveCharset, resolveRamp } from './ramps.js';
export type { CharsetName } from './ramps.js';
export type { RampName } from './ramps.js';
export { toAnsi, toHtml, toText } from './render.js';
export { TWEMOJI_BASE, TWEMOJI_VERSION, twemojiCodepoints, twemojiUrl } from './twemoji.js';
export type { AsciiArt, AsciiOptions, Cell, Charset, ColorMode, Dither, Ramp, Raster, RenderMode } from './types.js';
export { EFFECT_INFO, EFFECTS, animateRaster, animationToText, resolveEffects } from './animate.js';
export type { AnimationOptions, AnimationText, AsciiAnimation, Effect } from './animate.js';
