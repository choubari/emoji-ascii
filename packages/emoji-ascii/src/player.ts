import type { AnimationText, AsciiAnimation } from './animate.js';
import { toHtml } from './render.js';
import type { AsciiArt } from './types.js';

export interface PlayerOptions {
  /** Overrides the animation's own rate. */
  fps?: number;
  /** @default true */
  loop?: boolean;
  /** @default true */
  autoplay?: boolean;
  /**
   * Show the first frame only when the visitor asked for reduced motion.
   * @default true
   */
  respectReducedMotion?: boolean;
  /** Pause while the element is scrolled out of view. @default true */
  pauseOffscreen?: boolean;
}

export interface Player {
  play(): void;
  pause(): void;
  /** Show one frame and pause there. */
  seek(frame: number): void;
  readonly playing: boolean;
  readonly frame: number;
  /** Stop and release observers. The last frame stays on screen. */
  destroy(): void;
}

const isArt = (f: AsciiArt | string): f is AsciiArt => typeof f !== 'string';

/**
 * Play an animation into any element — a `<pre>` is ideal. No framework
 * needed: this is the whole runtime.
 *
 * Accepts either a full `AsciiAnimation` (colors are kept) or the compact
 * `{ fps, frames: string[] }` form produced by `animationToText`, which is
 * what you would bake into a site.
 */
export function playAscii(
  target: HTMLElement,
  animation: AsciiAnimation | AnimationText,
  options: PlayerOptions = {},
): Player {
  const { loop = true, autoplay = true, respectReducedMotion = true, pauseOffscreen = true } = options;
  const fps = options.fps ?? animation.fps;
  const colored =
    ('html' in animation && animation.html === true) ||
    ('columns' in animation && animation.frames.some((f) => isArt(f) && f.cells.some((r) => r.some((c) => c.color))));

  // Pre-render every frame once; playback is only assignment.
  const frames: string[] = (animation.frames as (AsciiArt | string)[]).map((f) =>
    isArt(f) ? (colored ? toHtml(f) : f.text) : f,
  );
  if (!frames.length) throw new Error('Animation has no frames');

  let index = 0;
  let playing = false;
  let visible = true;
  let raf = 0;
  let last = 0;
  let carry = 0;
  const frameMs = 1000 / fps;

  const draw = (i: number) => {
    index = i;
    if (colored) target.innerHTML = frames[i]!;
    else target.textContent = frames[i]!;
  };

  const tick = (now: number) => {
    raf = 0;
    if (!playing || !visible) return;
    carry += now - last;
    last = now;
    if (carry >= frameMs) {
      const steps = Math.floor(carry / frameMs);
      carry -= steps * frameMs;
      let next = index + steps;
      if (next >= frames.length) {
        if (!loop) {
          draw(frames.length - 1);
          playing = false;
          return;
        }
        next %= frames.length;
      }
      draw(next);
    }
    raf = requestAnimationFrame(tick);
  };

  const schedule = () => {
    if (!raf && playing && visible) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };

  const reduced =
    respectReducedMotion &&
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  let io: IntersectionObserver | undefined;
  if (pauseOffscreen && typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      schedule();
    });
    io.observe(target);
  }

  draw(0);
  const player: Player = {
    play() {
      if (reduced) return;
      playing = true;
      schedule();
    },
    pause() {
      playing = false;
    },
    seek(frame) {
      playing = false;
      draw(((Math.round(frame) % frames.length) + frames.length) % frames.length);
    },
    get playing() {
      return playing;
    },
    get frame() {
      return index;
    },
    destroy() {
      playing = false;
      if (raf) cancelAnimationFrame(raf);
      io?.disconnect();
    },
  };
  if (autoplay) player.play();
  return player;
}
