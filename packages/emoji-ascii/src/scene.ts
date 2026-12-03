import { animateRaster, type AnimationOptions, type Effect } from './animate.js';
import { renderField, prepareField } from './ascii.js';
import { loadEmoji, type LoadOptions } from './load.js';
import { toHtml } from './render.js';
import type { AsciiArt } from './types.js';

/** Live layers drawn behind the emoji, every frame. */
export const BACKGROUNDS = ['stars', 'waves', 'ripple'] as const;
export type Background = (typeof BACKGROUNDS)[number];

export interface SceneOptions extends Omit<AnimationOptions, 'columns' | 'charAspect' | 'effect'>, LoadOptions {
  emoji: string;
  /** Effects for the emoji itself. Empty for a still emoji. @default [] */
  effect?: Effect | Effect[];
  /**
   * Live background layers: `stars` twinkle, `waves` drift slowly, `ripple`
   * rings out from the pointer.
   * @default ['stars']
   */
  background?: Background[];
  /**
   * Emoji height as a fraction of the scene height. It shrinks further when
   * the scene is too narrow, so it is never cut off. @default 0.8
   */
  scale?: number;
  /**
   * Emoji centre, as fractions of the scene width and height. Clamped so the
   * emoji stays fully inside the scene. @default [0.5, 0.5]
   */
  position?: [number, number];
  /** Characters for the background, lightest first. @default ' .:-=+' */
  backgroundRamp?: string;
  /** Hard cap on the grid width, to bound cost on huge screens. @default 220 */
  maxColumns?: number;
  /** Show one still frame to visitors who prefer reduced motion. @default true */
  respectReducedMotion?: boolean;
}

export interface Scene {
  /** Change any option; only what changed is recomputed. */
  update(options: Partial<SceneOptions>): Promise<void>;
  /** Stop, unhook every listener and remove the layers. */
  destroy(): void;
}

const TAU = Math.PI * 2;

function hash(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const LAYER_STYLE =
  'position:absolute;inset:0;margin:0;overflow:hidden;white-space:pre;pointer-events:none;user-select:none;font:inherit;line-height:inherit;letter-spacing:0';

/**
 * Mount a live scene into `container`: an emoji (still or animated) over a
 * background that is drawn every frame and reacts to the pointer — the style
 * of an ASCII hero section.
 *
 * The scene fills the container, whose size you control with CSS. Text color
 * and font are inherited; style the layers with `.emoji-ascii-background`
 * and `.emoji-ascii-subject`.
 *
 * @example
 * const scene = await mountEmojiScene(hero, {
 *   emoji: '🚀', effect: ['fly', 'trail'], background: ['stars', 'ripple'],
 * });
 */
export async function mountEmojiScene(container: HTMLElement, initial: SceneOptions): Promise<Scene> {
  let options: SceneOptions = { ...initial };

  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  const bgLayer = document.createElement('pre');
  const fgLayer = document.createElement('pre');
  bgLayer.className = 'emoji-ascii-background';
  fgLayer.className = 'emoji-ascii-subject';
  bgLayer.setAttribute('part', 'background');
  fgLayer.setAttribute('part', 'subject');
  for (const layer of [bgLayer, fgLayer]) {
    layer.style.cssText = LAYER_STYLE;
    layer.setAttribute('aria-hidden', 'true');
    container.append(layer);
  }
  bgLayer.style.opacity = 'var(--emoji-ascii-background-opacity, 0.45)';

  // Grid, measured from the inherited font.
  let cols = 0;
  let rows = 0;
  let charW = 0;
  let lineH = 0;
  // Subject frames, pre-rendered as per-line text and HTML.
  let frames: { lines: string[]; html: string[] | null; mask: Uint8Array }[] = [];
  let fps = 24;
  let subjectCols = 0;
  let subjectRows = 0;
  let offsetX = 0;
  let offsetY = 0;

  const pointer = { x: -1e4, y: -1e4, at: -1e4 };
  let raf = 0;
  let start = performance.now();
  let visible = true;
  let destroyed = false;
  let token = 0;

  const reduced = () =>
    options.respectReducedMotion !== false &&
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * Measure the font and the box. Returns false while the container is not
   * laid out (hidden, detached, zero-sized): nothing sensible can be drawn
   * yet, and a zero glyph width would make the emoji infinitely wide.
   */
  function measure(): boolean {
    const probe = document.createElement('span');
    probe.textContent = 'M'.repeat(40);
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit';
    fgLayer.append(probe);
    const w = probe.getBoundingClientRect().width / 40;
    probe.remove();
    const rect = container.getBoundingClientRect();
    if (!(w > 0) || !(rect.width > 0) || !(rect.height > 0)) return false;
    charW = w;
    lineH = parseFloat(getComputedStyle(fgLayer).lineHeight) || charW * 2;
    cols = Math.max(8, Math.min(options.maxColumns ?? 220, Math.floor(rect.width / charW)));
    rows = Math.max(4, Math.floor(rect.height / lineH));
    return true;
  }

  async function buildSubject() {
    const my = ++token;
    const raster = await loadEmoji(options.emoji, options);
    if (my !== token || destroyed) return;
    const scale = Math.max(0.05, Math.min(1.5, options.scale ?? 0.8));
    const charAspect = charW / lineH;
    const aspect = raster.width / raster.height;
    subjectRows = Math.max(2, Math.round(rows * scale));
    // Never wider than the scene: on a narrow (phone) container the height
    // gives way, so the emoji shrinks instead of being cut off.
    const widest = Math.max(2, cols - 2);
    if ((subjectRows / charAspect) * aspect > widest) subjectRows = Math.max(2, Math.floor((widest * charAspect) / aspect));
    subjectCols = Math.max(2, Math.round((subjectRows / charAspect) * aspect));
    const effects = options.effect === undefined ? [] : Array.isArray(options.effect) ? options.effect : [options.effect];
    const common = { ...options, columns: subjectCols, charAspect };
    let arts: AsciiArt[];
    if (effects.length) {
      const anim = animateRaster(raster, { ...common, effect: effects });
      arts = anim.frames;
      fps = anim.fps;
    } else {
      arts = [renderField(prepareField(raster, common), common)];
    }
    const colored = options.color === 'original';
    frames = arts.map((art) => {
      const mask = new Uint8Array(art.columns * art.rows);
      art.cells.forEach((row, y) => row.forEach((c, x) => (mask[y * art.columns + x] = c.char === ' ' ? 0 : 1)));
      return {
        lines: art.cells.map((row) => row.map((c) => c.char).join('')),
        // Plain spaces for empty cells, like the padding and the background
        // layer, so colored and plain lines are the same width.
        html: colored ? toHtml({ ...art, blank: ' ' }).split('\n') : null,
        mask,
      };
    });
    subjectRows = arts[0]!.rows;
    const [px, py] = options.position ?? [0.5, 0.5];
    // Clamp so the whole emoji stays on screen wherever `position` asks for it.
    const clamp = (n: number, hi: number) => Math.max(0, Math.min(Math.max(0, hi), n));
    offsetX = clamp(Math.round(px * cols - subjectCols / 2), cols - subjectCols);
    offsetY = clamp(Math.round(py * rows - subjectRows / 2), rows - subjectRows);
  }

  const backgrounds = () => new Set(options.background ?? ['stars']);

  function draw(now: number) {
    const t = (now - start) / 1000;
    const frame = frames.length ? frames[Math.floor(t * fps) % frames.length]! : null;
    const bg = backgrounds();
    const ramp = options.backgroundRamp ?? ' .:-=+';
    const steps = ramp.length - 1;
    const intensity = options.intensity ?? 1;

    let fgText = '';
    let fgHtml = '';
    let bgText = '';
    for (let y = 0; y < rows; y++) {
      const sy = y - offsetY;
      const inRow = frame && sy >= 0 && sy < subjectRows;
      for (let x = 0; x < cols; x++) {
        const sx = x - offsetX;
        if (inRow && sx >= 0 && sx < subjectCols && frame!.mask[sy * subjectCols + sx]) {
          bgText += ' ';
          continue;
        }
        let v = 0;
        // Slow diagonal swells, gently modulated along their length, so
        // they read as moving water rather than a grid of blobs.
        if (bg.has('waves')) v += 0.34 * Math.sin(0.09 * x + 0.21 * y - 0.7 * t) * (0.65 + 0.35 * Math.sin(0.04 * x - 0.3 * t));
        if (bg.has('ripple')) {
          const dx = x - pointer.x;
          const dy = (y - pointer.y) * (lineH / charW);
          const d = Math.sqrt(dx * dx + dy * dy);
          const age = Math.min(1, (now - pointer.at) / 4000);
          v += Math.max(0, 1 - d / 38) * Math.sin(0.5 * d - 4.5 * t) * (1 - age);
        }
        v *= intensity;
        if (v > 0.16) {
          bgText += ramp[Math.max(1, Math.min(steps, Math.floor(v * steps)))];
        } else if (bg.has('stars')) {
          const h = hash(x, y);
          const twinkle = 0.5 + 0.5 * Math.sin(t * (1 + h * 2) + h * 40);
          bgText += h > 0.992 && twinkle > 0.3 ? '*' : h > 0.968 && twinkle > 0.2 ? '·' : ' ';
        } else {
          bgText += ' ';
        }
      }
      if (y < rows - 1) bgText += '\n';

      // Foreground: the subject's line, placed at its offset and clipped.
      if (inRow) {
        const left = Math.max(0, offsetX);
        const from = Math.max(0, -offsetX);
        const to = Math.min(subjectCols, cols - offsetX);
        if (frame!.html && from === 0 && to === subjectCols) {
          fgHtml += ' '.repeat(left) + frame!.html[sy]!;
        } else {
          const text = frame!.lines[sy]!.slice(from, to);
          fgHtml += ' '.repeat(left) + text.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
        }
        fgText += ' '.repeat(left) + frame!.lines[sy]!.slice(from, to);
      }
      if (y < rows - 1) {
        fgText += '\n';
        fgHtml += '\n';
      }
    }
    bgLayer.textContent = bgText;
    if (frame?.html) fgLayer.innerHTML = fgHtml;
    else fgLayer.textContent = fgText;
  }

  function loop(now: number) {
    raf = 0;
    if (destroyed || !visible) return;
    draw(now);
    raf = requestAnimationFrame(loop);
  }

  function run() {
    if (destroyed) return;
    if (reduced()) {
      draw(start);
      return;
    }
    if (!raf && visible) raf = requestAnimationFrame(loop);
  }

  async function rebuild() {
    // Not laid out yet: the ResizeObserver calls back once it is.
    if (!measure()) return;
    await buildSubject();
    if (!raf) draw(performance.now());
  }

  const onPointer = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    pointer.x = (e.clientX - rect.left) / charW;
    pointer.y = (e.clientY - rect.top) / lineH;
    pointer.at = performance.now();
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  const ro = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => void rebuild(), 120);
  });
  ro.observe(container);

  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    run();
  });
  io.observe(container);

  await rebuild();
  start = performance.now();
  run();

  return {
    async update(patch) {
      options = { ...options, ...patch };
      await rebuild();
    },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onPointer);
      bgLayer.remove();
      fgLayer.remove();
    },
  };
}
