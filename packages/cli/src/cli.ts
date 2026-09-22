#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  QUALITY_PRESETS,
  rasterToAscii,
  toAnsi,
  toHtml,
  withQuality,
} from '@choubari/emoji-ascii';
import type { AsciiOptions, ColorMode, QualityPreset } from '@choubari/emoji-ascii';
import { rasterizeEmoji } from './rasterize.js';

const FORMATS = ['text', 'ansi', 'json', 'html'] as const;
type Format = (typeof FORMATS)[number];

const USAGE = `
emoji-ascii — turn emoji into ASCII art

  emoji-ascii <emoji...> [options]

Options
  -c, --columns <n>     Output width in characters (overrides --quality)
  -q, --quality <name>  ${Object.keys(QUALITY_PRESETS).join(' | ')}        (default: balanced)
  -r, --ramp <name|str> blocks | standard | detailed | minimal | binary | dots,
                        or your own characters, lightest first
      --color <mode>    none | original | #rrggbb                  (default: none)
      --invert          Map bright pixels to sparse characters (for light backgrounds)
      --aspect <n>      Character cell width/height ratio          (default: 0.5)
      --alpha <n>       Alpha below which a cell is blank, 0-1     (default: 0.35)
      --gamma <n>       <1 lifts midtones, >1 crushes them         (default: 1)
      --contrast <n>    Contrast around mid-grey                   (default: 1)
      --brightness <n>  Offset applied after gamma, -1 to 1        (default: 0)
      --size <px>       Rasterization resolution                   (default: 256)
  -f, --format <fmt>    ${FORMATS.join(' | ')}                     (default: ansi)
  -o, --out <dir>       Write one file per emoji instead of printing
  -h, --help

Examples
  emoji-ascii 👀
  emoji-ascii 👀 ✨ --quality detailed --color original
  emoji-ascii 📦 --ramp blocks --format json --out ./assets/ascii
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
    },
  });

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

  const size = num(values.size, '--size') ?? 256;
  if (values.out) await mkdir(values.out, { recursive: true });

  for (const emoji of positionals) {
    const art = rasterToAscii(await rasterizeEmoji(emoji, size), renderOptions);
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

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(`emoji-ascii: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  },
);
