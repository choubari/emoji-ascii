import { resolveOptions } from 'emoji-ascii';
import { isAnimated, isScene, type Studio } from './state';

export type SnippetId = 'html' | 'react' | 'next' | 'js' | 'cli';

export interface Snippet {
  id: SnippetId;
  label: string;
  /** One-line install, shown above the code. */
  install: string;
  code: string;
  note?: string;
}

const LIB = resolveOptions({});
const ANIM_DEFAULTS = { intensity: 1, fps: 16, frames: 40, direction: 45 };
const CDN = 'https://cdn.jsdelivr.net/npm/emoji-ascii@0/dist/element.js';

type Value = string | number | boolean | string[];

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Options that differ from what the library would do on its own, in a stable order. */
export function changedOptions(s: Studio): [string, Value][] {
  const out: [string, Value][] = [];
  const push = (key: string, value: Value, fallback: Value) => {
    if (JSON.stringify(value) !== JSON.stringify(fallback)) out.push([key, typeof value === 'number' ? round(value) : value]);
  };
  push('columns', s.columns, LIB.columns);
  push('mode', s.mode, LIB.mode);
  if (s.mode === 'shape') push('charset', s.charset, LIB.charset);
  if (s.mode === 'shape' || s.mode === 'ramp') push('ramp', s.ramp, LIB.ramp);
  push('fill', s.fill, LIB.fill);
  push('edges', s.edges, LIB.edges);
  push('detail', s.detail, LIB.detail);
  push('depth', s.depth, LIB.depth);
  if (s.mode === 'shape') push('sharpness', s.sharpness, LIB.sharpness);
  push('rotate', s.rotate, LIB.rotate);
  if (s.color === 'original') push('onLight', s.stage === 'light', false);
  if (s.mode !== 'shape') push('dither', s.dither, s.mode === 'braille' ? 'atkinson' : 'none');
  if (s.color === 'original') out.push(['color', 'original']);
  if (isAnimated(s)) {
    out.push(['effect', s.effects]);
    push('intensity', s.intensity, ANIM_DEFAULTS.intensity);
    push('fps', s.fps, ANIM_DEFAULTS.fps);
    push('frames', s.frames, ANIM_DEFAULTS.frames);
    if (s.effects.includes('fly') || s.effects.includes('trail')) push('direction', s.direction, ANIM_DEFAULTS.direction);
  }
  if (isScene(s)) {
    out.push(['background', s.background]);
    push('scale', s.scale, 0.8);
  }
  return out;
}

/** A single CSS color the art is tinted with, if the user picked one. */
const tint = (s: Studio) => (s.color.startsWith('#') ? s.color : null);

const js = (v: Value): string =>
  Array.isArray(v) ? `[${v.map((x) => `'${x}'`).join(', ')}]` : typeof v === 'string' ? `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : String(v);

function objectLiteral(entries: [string, Value][], indent = '  '): string {
  if (!entries.length) return '{}';
  return `{\n${entries.map(([k, v]) => `${indent}  ${k}: ${js(v)},`).join('\n')}\n${indent}}`;
}

/** `onLight` -> `on-light`, for HTML attributes and CLI flags. */
const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function html(s: Studio): Snippet {
  const attrs = changedOptions(s)
    .filter(([k]) => k !== 'columns' || !isScene(s))
    .map(([k, v]) => (v === true ? kebab(k) : `${kebab(k)}="${attr(Array.isArray(v) ? v.join(' ') : String(v))}"`));
  const style = [tint(s) ? `color: ${tint(s)}` : '', isScene(s) ? 'height: 360px' : 'width: 480px'].filter(Boolean).join('; ');
  const tag = `<emoji-ascii\n  emoji="${s.emoji}"${attrs.map((a) => `\n  ${a}`).join('')}\n  style="${style}"\n></emoji-ascii>`;
  return {
    id: 'html',
    label: 'HTML',
    install: 'No install: load it from a CDN',
    code: `<script type="module" src="${CDN}"></script>\n\n${tag}`,
    note: 'Works in plain HTML, Vue, Svelte, Astro and Angular: it is a standard web component.',
  };
}

const jsx = (k: string, v: Value) =>
  v === true ? k : typeof v === 'string' ? `${k}="${attr(v)}"` : `${k}={${js(v)}}`;

function react(s: Studio): Snippet {
  const component = isScene(s) ? 'EmojiAsciiScene' : isAnimated(s) ? 'EmojiAsciiAnimation' : 'EmojiAscii';
  const props = [`emoji="${s.emoji}"`, ...changedOptions(s).filter(([k]) => !(isScene(s) && k === 'columns')).map(([k, v]) => jsx(k, v))];
  const style = [tint(s) ? `color: '${tint(s)}'` : '', isScene(s) ? 'height: 360' : 'width: 480'].filter(Boolean).join(', ');
  props.push(`style={{ ${style} }}`);
  return {
    id: 'react',
    label: 'React',
    install: 'npm i emoji-ascii',
    code: `import { ${component} } from 'emoji-ascii/react';\n\nexport function Art() {\n  return (\n    <${component}\n${props.map((p) => `      ${p}`).join('\n')}\n    />\n  );\n}`,
  };
}

function next(s: Studio): Snippet {
  const opts = changedOptions(s).filter(([k]) => k !== 'background' && k !== 'scale');
  const animated = isAnimated(s);
  const style = tint(s) ? ` style={{ color: '${tint(s)}' }}` : '';
  const code = animated
    ? `// A Server Component: the frames are computed at build time,\n// the browser only plays strings.\nimport { animationToText, emojiToAnimation } from 'emoji-ascii';\nimport { AsciiPlayer } from 'emoji-ascii/react';\n\nexport default async function Art() {\n  const animation = await emojiToAnimation('${s.emoji}', ${objectLiteral(opts)});\n  return <AsciiPlayer animation={animationToText(animation${s.color === 'original' ? ', { html: true }' : ''})}${style} />;\n}`
    : `// A Server Component: the art is computed at build time and shipped\n// as plain HTML. No client JavaScript at all.\nimport { emojiToAscii } from 'emoji-ascii';\nimport { AsciiArtView } from 'emoji-ascii/react';\n\nexport default async function Art() {\n  const art = await emojiToAscii('${s.emoji}', ${objectLiteral(opts)});\n  return <AsciiArtView art={art}${style} />;\n}`;
  return {
    id: 'next',
    label: 'Next.js',
    install: 'npm i emoji-ascii @resvg/resvg-js',
    code,
    note: "Add serverExternalPackages: ['@resvg/resvg-js'] to next.config. Scenes (live backgrounds) need the client: use the React tab.",
  };
}

function vanilla(s: Studio): Snippet {
  const opts = changedOptions(s);
  if (isScene(s)) {
    return {
      id: 'js',
      label: 'JavaScript',
      install: 'npm i emoji-ascii',
      code: `import { mountEmojiScene } from 'emoji-ascii/browser';\n\n// The scene fills its container: give it a size with CSS.\nconst scene = await mountEmojiScene(document.querySelector('#hero'), ${objectLiteral(
        [['emoji', s.emoji], ...opts.filter(([k]) => k !== 'columns')],
        '',
      )});\n\n// Later: scene.update({ emoji: '🚀' }) or scene.destroy()`,
    };
  }
  const animated = isAnimated(s);
  const code = animated
    ? `import { emojiToAnimation } from 'emoji-ascii';\nimport { fitAscii, playAscii } from 'emoji-ascii/browser';\n\nconst animation = await emojiToAnimation('${s.emoji}', ${objectLiteral(opts, '')});\n\n// A <pre> is ideal. fitAscii sizes it to its parent.\nconst pre = document.querySelector('#art');\nfitAscii(pre, animation);\nplayAscii(pre, animation);`
    : `import { emojiToAscii, toHtml } from 'emoji-ascii';\nimport { fitAscii } from 'emoji-ascii/browser';\n\nconst art = await emojiToAscii('${s.emoji}', ${objectLiteral(opts, '')});\n\n// art.text is plain text; toHtml(art) keeps the colors.\nconst pre = document.querySelector('#art');\npre.innerHTML = toHtml(art);\nfitAscii(pre, art); // sizes it to its parent`;
  return { id: 'js', label: 'JavaScript', install: 'npm i emoji-ascii', code };
}

const shell = (v: string) => (/^[\w.,#:/+-]+$/.test(v) ? v : `'${v.replace(/'/g, `'\\''`)}'`);

function cli(s: Studio): Snippet {
  const flags: string[] = [];
  for (const [k, v] of changedOptions(s)) {
    if (k === 'background' || k === 'scale') continue;
    if (k === 'effect') flags.push(`--animate ${(v as string[]).join(',')}`);
    else if (k === 'columns') flags.push(`-c ${v}`);
    else if (v === true) flags.push(`--${kebab(k)}`);
    else flags.push(`--${kebab(k)} ${shell(String(v))}`);
  }
  if (tint(s)) flags.push(`--color '${tint(s)}'`);
  return {
    id: 'cli',
    label: 'CLI',
    install: 'No install: runs with npx',
    code: `npx emoji-ascii-cli ${s.emoji} ${flags.join(' ')}`.trim() + (isAnimated(s) ? '\n\n# Save the frames for a website instead of playing them:\n' + `npx emoji-ascii-cli ${s.emoji} ${flags.join(' ')} -f json > art.json` : ''),
  };
}

export function snippets(s: Studio): Snippet[] {
  return [html(s), react(s), next(s), vanilla(s), cli(s)];
}
