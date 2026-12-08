import { animateRaster, EFFECTS, type AnimationOptions, type Effect } from './animate.js';
import { rasterToAscii } from './ascii.js';
import { EmojiAsciiError } from './emoji.js';
import { loadEmoji } from './load.js';
import { playAscii, type Player } from './player.js';
import { toHtml } from './render.js';
import { BACKGROUNDS, mountEmojiScene, type Background, type Scene } from './scene.js';

const NUMBER_ATTRS = [
  'columns',
  'fill',
  'edges',
  'detail',
  'depth',
  'sharpness',
  'saturation',
  'rotate',
  'gamma',
  'contrast',
  'brightness',
  'frames',
  'fps',
  'intensity',
  'direction',
  'seed',
  'scale',
  'alpha-threshold',
  'char-aspect',
] as const;
const STRING_ATTRS = ['mode', 'charset', 'ramp', 'dither'] as const;
const BOOLEAN_ATTRS = ['invert', 'on-light', 'normalize'] as const;
const ATTRS = ['emoji', 'color', 'effect', 'source', 'background', 'position', ...BOOLEAN_ATTRS, ...NUMBER_ATTRS, ...STRING_ATTRS];

/** `alpha-threshold` -> `alphaThreshold`: attributes are kebab-case. */
const camel = (name: string) => name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

const STYLE = `
:host { display: block; color: inherit; overflow: hidden; }
:host([hidden]) { display: none; }
.box { position: relative; width: 100%; height: 100%; }
pre {
  margin: 0;
  font-family: var(--emoji-ascii-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  /* A line two glyphs tall: the exact 1:2 cell the art is drawn for, in any
     monospace font. A different line height would stretch the art. */
  line-height: 2ch;
  white-space: pre;
  letter-spacing: 0;
}
.box.scene { font-family: var(--emoji-ascii-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); font-size: var(--emoji-ascii-font-size, 10px); line-height: 2ch; }
.fallback { font: inherit; opacity: .7; }`;

const words = (value: string | null) => (value ?? '').split(/[\s,]+/).filter(Boolean);

/**
 * `<emoji-ascii emoji="🚀" effect="float" color="original">` — works in any
 * framework, or none. Every option is an attribute of the same name;
 * `effect` and `background` take space-separated lists.
 *
 * Without `background`, the art is sized to the element's width. With it, the
 * element becomes a live scene that fills its own box — give it a height.
 *
 * Fires `render` when drawn and `error` (detail: an `EmojiAsciiError`) when
 * the emoji cannot be drawn.
 */
// Importing this module during server rendering must not throw.
const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

export class EmojiAsciiElement extends Base {
  static observedAttributes = ATTRS;

  private box: HTMLDivElement;
  private pre: HTMLPreElement | null = null;
  private player: Player | null = null;
  private scene: Scene | null = null;
  private resize: ResizeObserver | null = null;
  private columns = 64;
  private token = 0;
  private queued = false;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = STYLE;
    this.box = document.createElement('div');
    this.box.className = 'box';
    this.box.setAttribute('part', 'box');
    root.append(style, this.box);
  }

  connectedCallback() {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'img');
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(this);
    // A web font may swap in after the first fit, with a different advance.
    document.fonts?.ready.then(() => {
      this.advance = 0;
      this.fit();
    });
    this.schedule();
  }

  disconnectedCallback() {
    this.resize?.disconnect();
    this.teardown();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.schedule();
  }

  /** Coalesce a burst of attribute changes into one render. */
  private schedule() {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      void this.render();
    });
  }

  private teardown() {
    this.player?.destroy();
    this.player = null;
    this.scene?.destroy();
    this.scene = null;
  }

  /** Glyph advance as a fraction of the font size, measured in the real font. */
  private advance = 0;

  private fit() {
    const width = this.clientWidth;
    if (!width || !this.pre) return;
    if (!this.advance) {
      const probe = document.createElement('span');
      probe.textContent = '0'.repeat(50);
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-size:100px';
      this.pre.append(probe);
      this.advance = probe.getBoundingClientRect().width / 50 / 100 || 0.6;
      probe.remove();
    }
    // Exactly `columns` glyphs across the element's width.
    this.pre.style.fontSize = `${width / (this.columns * this.advance)}px`;
  }

  private options(): AnimationOptions {
    const o: Record<string, unknown> = {};
    for (const name of NUMBER_ATTRS) {
      const v = this.getAttribute(name);
      if (v !== null && v !== '' && Number.isFinite(+v)) o[camel(name)] = +v;
    }
    for (const name of STRING_ATTRS) {
      const v = this.getAttribute(name);
      if (v) o[name] = v;
    }
    // Boolean attributes: present means on, unless written as ="false".
    for (const name of BOOLEAN_ATTRS) {
      if (this.hasAttribute(name)) o[camel(name)] = this.getAttribute(name) !== 'false';
    }
    const color = this.getAttribute('color') ?? 'none';
    o.color = color === 'original' ? 'original' : 'none';
    // A single color is just CSS: no per-cell spans needed.
    this.box.style.color = color !== 'none' && color !== 'original' ? color : '';
    return o as AnimationOptions;
  }

  private effects(): Effect[] {
    const list = words(this.getAttribute('effect'));
    const unknown = list.filter((e) => !(EFFECTS as readonly string[]).includes(e));
    if (unknown.length) console.warn(`<emoji-ascii>: unknown effect ${unknown.join(', ')}. Known: ${EFFECTS.join(', ')}`);
    return list.filter((e): e is Effect => (EFFECTS as readonly string[]).includes(e));
  }

  private fail(emoji: string, error: unknown) {
    const err =
      error instanceof EmojiAsciiError ? error : new EmojiAsciiError('LOAD_FAILED', emoji, String((error as Error)?.message ?? error));
    this.teardown();
    this.box.className = 'box';
    // Show the emoji itself: degrade to the real thing, never to nothing.
    const fallback = document.createElement('span');
    fallback.className = 'fallback';
    fallback.setAttribute('part', 'fallback');
    fallback.textContent = err.code === 'NOT_AN_EMOJI' ? '' : emoji;
    this.box.replaceChildren(fallback);
    this.dataset.state = err.code === 'UNSUPPORTED_EMOJI' ? 'unsupported' : 'error';
    this.dispatchEvent(new CustomEvent('error', { detail: err }));
  }

  private async render() {
    const token = ++this.token;
    const emoji = this.getAttribute('emoji')?.trim();
    if (!emoji) return;
    const options = this.options();
    const source = this.getAttribute('source') === 'system' ? 'system' : 'twemoji';
    if (!this.hasAttribute('aria-label') || this.dataset.autoLabel) {
      this.setAttribute('aria-label', `${emoji} as ASCII art`);
      this.dataset.autoLabel = '1';
    }
    this.dataset.state = 'loading';

    const backgrounds = words(this.getAttribute('background')).filter((b): b is Background =>
      (BACKGROUNDS as readonly string[]).includes(b),
    );
    if (this.hasAttribute('background')) {
      // Scene mode: a live layered canvas that fills the element.
      const position = words(this.getAttribute('position')).map(Number);
      const sceneOptions = {
        ...options,
        emoji,
        source,
        effect: this.effects(),
        background: backgrounds,
        ...(position.length === 2 && position.every(Number.isFinite) ? { position: position as [number, number] } : {}),
      } as const;
      try {
        if (this.scene) {
          await this.scene.update(sceneOptions);
        } else {
          this.teardown();
          this.pre = null;
          this.box.className = 'box scene';
          this.box.replaceChildren();
          this.scene = await mountEmojiScene(this.box, sceneOptions);
        }
      } catch (error) {
        if (token === this.token) this.fail(emoji, error);
        return;
      }
      if (token !== this.token) return;
      this.dataset.state = 'ready';
      this.dispatchEvent(new CustomEvent('render'));
      return;
    }

    let raster;
    try {
      raster = await loadEmoji(emoji, { source });
    } catch (error) {
      if (token === this.token) this.fail(emoji, error);
      return;
    }
    if (token !== this.token) return;

    this.teardown();
    if (!this.pre) {
      this.pre = document.createElement('pre');
      this.pre.setAttribute('aria-hidden', 'true');
      this.pre.setAttribute('part', 'art');
    }
    this.box.className = 'box';
    this.box.replaceChildren(this.pre);
    this.columns = options.columns ?? 64;
    this.fit();

    const effects = this.effects();
    if (effects.length) {
      this.player = playAscii(this.pre, animateRaster(raster, { ...options, effect: effects }));
    } else {
      const art = rasterToAscii(raster, options);
      if (options.color === 'original') this.pre.innerHTML = toHtml(art);
      else this.pre.textContent = art.text;
    }
    this.dataset.state = 'ready';
    this.dispatchEvent(new CustomEvent('render'));
  }
}

/** Register the element under `tag`. Safe to call more than once. */
export function defineEmojiAscii(tag = 'emoji-ascii') {
  if (typeof customElements !== 'undefined' && !customElements.get(tag)) {
    customElements.define(tag, class extends EmojiAsciiElement {});
  }
}

defineEmojiAscii();
