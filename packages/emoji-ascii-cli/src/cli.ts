#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  CHARSETS,
  EFFECTS,
  QUALITY_PRESETS,
  RAMPS,
  animationToText,
  emojiToAnimation,
  emojiToAscii,
  toAnsi,
  toHtml,
  withQuality,
} from 'emoji-ascii';
import type { AsciiOptions, ColorMode, Dither, Effect, QualityPreset, RenderMode } from 'emoji-ascii';

const FORMATS = ['text', 'ansi', 'json', 'html'] as const;
type Format = (typeof FORMATS)[number];

const USAGE = `
emoji-ascii — turn emoji into ASCII art

  emoji-ascii <emoji...> [options]

Options
  -c, --columns <n>     Output width in characters (overrides --quality)
  -q, --quality <name>  ${Object.keys(QUALITY_PRESETS).join(' | ')}       (default: balanced)
  -m, --mode <name>     shape | ramp | braille | quadrants          (default: shape)
      --charset <name|str>  shape mode characters: ${Object.keys(CHARSETS).join(' | ')},
                        or your own (printable ASCII)
  -r, --ramp <name|str> ${Object.keys(RAMPS).join(' | ')},
                        or your own characters, lightest first
      --color <mode>    none | original | #rrggbb                   (default: none)
      --invert          Dense glyphs for dark pixels (for light backgrounds)
      --on-light        With --color original: darken colors too pale for a light page
      --saturation <n>  With --color original: color vividness, 0-2  (default: 1)
      --fill <n>        How much shading is drawn, 0-1; 0 = outline (default: 0.6)
      --edges <n>       Outline strength, 0-1                       (default: 0.9)
      --rotate <deg>    Turn the emoji counter-clockwise            (default: 0)
      --detail <n>      Local contrast boost, 0-2                   (default: 0.6)
      --depth <n>       Fake 3D lighting, 0-1                       (default: 0.4)
      --sharpness <n>   Stroke crispness in shape mode, 1-4         (default: 1.8)
      --dither <name>   none | floyd-steinberg | atkinson | ordered
      --no-normalize    Keep absolute brightness instead of stretching it
      --aspect <n>      Character cell width/height ratio           (default: 0.5)
      --alpha <n>       Coverage below which a cell is blank, 0-1   (default: 0.08)
      --gamma <n>       <1 lifts midtones, >1 crushes them          (default: 1)
      --contrast <n>    Contrast around mid-grey                    (default: 1)
      --brightness <n>  Offset applied after gamma, -1 to 1         (default: 0)
      --size <px>       Rasterization resolution                    (default: 512)

Animation
  -a, --animate <fx>    Comma-separated: ${EFFECTS.join(', ')}
      --frames <n>      Frames per loop                             (default: 40)
      --fps <n>         Playback rate                               (default: 16)
      --intensity <n>   Effect strength                             (default: 1)
      --direction <deg> Heading for fly and trail, 90 = up          (default: 45)
  In a terminal the animation plays until Ctrl-C. With --format json it is
  written as { fps, frames: string[] }, ready for playAscii() on a web page.

Output
  -f, --format <fmt>    ${FORMATS.join(' | ')}                      (default: ansi)
  -o, --out <dir>       Write one file per emoji instead of printing
  -v, --version
  -h, --help

Examples
  emoji-ascii 👀
  emoji-ascii 🦊 --quality detailed --color original
  emoji-ascii 🚀 --animate fly,trail,stars --color original
  emoji-ascii 🇲🇦 --animate wave --color original
  emoji-ascii ❤️ --fill 0 --edges 1                    # outline only
  emoji-ascii 🐱 --mode braille -c 80
  emoji-ascii 📦 --format json --out ./assets/ascii
`.trimStart();

function parseColor(value: string | undefined): ColorMode {
  if (!value || value === 'none') return 'none';
  if (value === 'original') return 'original';
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value)) return { mono: value };
  throw new Error(`--color expects none, original, or a hex color; got ${JSON.stringify(value)}`);
}

function num(value: string | undefined, flag: string): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${flag} expects a number; got ${JSON.stringify(value)}`);
  return n;
}

/** Drop keys whose value is `undefined` so they do not clobber preset defaults. */
function defined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      columns: { type: 'string', short: 'c' },
      quality: { type: 'string', short: 'q' },
      ramp: { type: 'string', short: 'r' },
      mode: { type: 'string', short: 'm' },
      charset: { type: 'string' },
      fill: { type: 'string' },
      edges: { type: 'string' },
      detail: { type: 'string' },
      depth: { type: 'string' },
      sharpness: { type: 'string' },
      saturation: { type: 'string' },
      dither: { type: 'string' },
      'no-normalize': { type: 'boolean' },
      'on-light': { type: 'boolean' },
      animate: { type: 'string', short: 'a' },
      frames: { type: 'string' },
      fps: { type: 'string' },
      intensity: { type: 'string' },
      direction: { type: 'string' },
      rotate: { type: 'string' },
      color: { type: 'string' },
      invert: { type: 'boolean' },
      aspect: { type: 'string' },
      alpha: { type: 'string' },
      gamma: { type: 'string' },
      contrast: { type: 'string' },
      brightness: { type: 'string' },
      size: { type: 'string' },
      format: { type: 'string', short: 'f' },
      out: { type: 'string', short: 'o' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });

  if (values.version) {
    const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
    process.stdout.write(`${pkg.version}\n`);
    return 0;
  }

  if (values.help || positionals.length === 0) {
    process.stdout.write(USAGE);
    return positionals.length === 0 && !values.help ? 1 : 0;
  }

  const quality = (values.quality ?? 'balanced') as QualityPreset;
  if (!(quality in QUALITY_PRESETS)) {
    throw new Error(`Unknown quality ${JSON.stringify(quality)}`);
  }
  const format = (values.format ?? (values.out ? 'text' : 'ansi')) as Format;
  if (!FORMATS.includes(format)) {
    throw new Error(`Unknown format ${JSON.stringify(format)}`);
  }

  const options: AsciiOptions = withQuality(
    quality,
    defined({
      columns: num(values.columns, '--columns'),
      ramp: values.ramp,
      mode: values.mode as RenderMode | undefined,
      charset: values.charset,
      fill: num(values.fill, '--fill'),
      edges: num(values.edges, '--edges'),
      detail: num(values.detail, '--detail'),
      depth: num(values.depth, '--depth'),
      sharpness: num(values.sharpness, '--sharpness'),
      saturation: num(values.saturation, '--saturation'),
      rotate: num(values.rotate, '--rotate'),
      dither: values.dither as Dither | undefined,
      normalize: values['no-normalize'] ? false : undefined,
      onLight: values['on-light'],
      invert: values.invert,
      charAspect: num(values.aspect, '--aspect'),
      alphaThreshold: num(values.alpha, '--alpha'),
      gamma: num(values.gamma, '--gamma'),
      contrast: num(values.contrast, '--contrast'),
      brightness: num(values.brightness, '--brightness'),
      color: parseColor(values.color),
    }),
  );

  // Color is meaningless in plain text, and `ansi` needs some color to show.
  const renderOptions: AsciiOptions =
    format === 'text' ? { ...options, color: 'none' } : options;

  const size = num(values.size, '--size') ?? 512;
  const effects = values.animate?.split(',').map((e) => e.trim()).filter(Boolean) as Effect[] | undefined;
  for (const e of effects ?? []) {
    if (!(EFFECTS as readonly string[]).includes(e)) throw new Error(`Unknown effect ${JSON.stringify(e)}`);
  }
  if (values.out) await mkdir(values.out, { recursive: true });

  if (effects?.length) {
    return animate(positionals, effects, renderOptions, format, size, values);
  }

  for (const emoji of positionals) {
    const art = await emojiToAscii(emoji, { ...renderOptions, size });
    const extension = { text: 'txt', ansi: 'txt', json: 'json', html: 'html' }[format];
    const body =
      format === 'json'
        ? JSON.stringify({ emoji, options: renderOptions, ...art }, null, 2)
        : format === 'html'
          ? toHtml(art)
          : format === 'ansi'
            ? toAnsi(art)
            : art.text;

    if (values.out) {
      const file = join(values.out, `${[...emoji].map((c) => c.codePointAt(0)!.toString(16)).join('-')}.${extension}`);
      await writeFile(file, body.endsWith('\n') ? body : `${body}\n`, 'utf8');
      process.stdout.write(`${emoji}  ${file}\n`);
    } else {
      process.stdout.write(`${body}\n`);
    }
  }

  return 0;
}

async function animate(
  emojis: string[],
  effect: Effect[],
  options: AsciiOptions,
  format: Format,
  size: number,
  values: { frames?: string; fps?: string; intensity?: string; direction?: string; out?: string },
): Promise<number> {
  const animOptions = {
    ...options,
    effect,
    frames: num(values.frames, '--frames'),
    fps: num(values.fps, '--fps'),
    intensity: num(values.intensity, '--intensity'),
    direction: num(values.direction, '--direction'),
  };
  const anims = [];
  for (const emoji of emojis) anims.push({ emoji, anim: await emojiToAnimation(emoji, { ...animOptions, size }) });

  if (format === 'json' || values.out) {
    if (values.out) await mkdir(values.out, { recursive: true });
    for (const { emoji, anim } of anims) {
      const body = JSON.stringify(animationToText(anim, { html: options.color === 'original' }));
      if (values.out) {
        const file = join(values.out, `${[...emoji].map((c) => c.codePointAt(0)!.toString(16)).join('-')}.json`);
        await writeFile(file, `${body}\n`, 'utf8');
        process.stdout.write(`${emoji}  ${file}\n`);
      } else process.stdout.write(`${body}\n`);
    }
    return 0;
  }

  // Play in the terminal: redraw in place, restore the cursor on exit.
  const { anim } = anims[0]!;
  const frames = anim.frames.map((f) => (format === 'ansi' ? toAnsi(f) : f.text));
  const out = process.stdout;
  out.write('\x1b[?25l');
  const restore = () => out.write('\x1b[?25h\n');
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      restore();
      process.exit(0);
    });
  }
  const height = anim.rows;
  out.write('\n'.repeat(height));
  let i = 0;
  const timer = setInterval(() => {
    out.write(`\x1b[${height}A\r` + frames[i]!.split('\n').map((l) => `\x1b[2K${l}`).join('\n') + '\n'.repeat(height - frames[i]!.split('\n').length + 1));
    i = (i + 1) % frames.length;
  }, 1000 / anim.fps);
  if (!out.isTTY) {
    clearInterval(timer);
    restore();
  }
  return new Promise(() => {});
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(`emoji-ascii: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  },
);
