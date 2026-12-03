/**
 * Browser-only helpers. Everything here needs a DOM; the conversion itself
 * lives in the main entry and runs anywhere.
 */
export { playAscii } from './player.js';
export type { Player, PlayerOptions } from './player.js';
export { BACKGROUNDS, mountEmojiScene } from './scene.js';
export type { Background, Scene, SceneOptions } from './scene.js';
