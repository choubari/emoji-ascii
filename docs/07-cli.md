# CLI

```bash
npx emoji-ascii-cli <emoji...> [options]
```

Prints in color in a terminal, plays animations until Ctrl‑C, and writes files
for websites.

## Examples

```bash
npx emoji-ascii-cli 🦊                                # in color
npx emoji-ascii-cli 🦊 🐱 🐶 -c 40                     # several at once
npx emoji-ascii-cli ❤️ --fill 0 --edges 1 --charset lines   # outline only
npx emoji-ascii-cli 🐶 --mode braille -c 100           # high resolution
npx emoji-ascii-cli 🚀 --animate fly,trail,stars       # plays until Ctrl-C
npx emoji-ascii-cli 🇲🇦 --animate wave --color original
npx emoji-ascii-cli 🚀 --animate fly,trail -f json > rocket.json   # for playAscii()
npx emoji-ascii-cli 👀 ✨ 📦 -f text --out ./ascii      # one file each
```

## Options

Every [option](./03-options.md) has a flag of the same name: `--mode`,
`--charset`, `--ramp`, `--fill`, `--edges`, `--detail`, `--depth`,
`--sharpness`, `--saturation`, `--rotate`, `--dither`, `--invert`, `--no-normalize`,
`--gamma`, `--contrast`, `--brightness`. Plus:

| Flag | |
| --- | --- |
| `-c, --columns <n>` | Output width. |
| `-q, --quality <name>` | `compact` (40), `balanced` (64), `detailed` (100) columns. |
| `--color <mode>` | `none`, `original`, or `#rrggbb`. |
| `-a, --animate <fx>` | Comma-separated [effects](./04-animation.md). |
| `--frames`, `--fps`, `--intensity`, `--direction` | Animation settings. |
| `-f, --format <fmt>` | `ansi` (default in a terminal), `text`, `html`, `json`. |
| `-o, --out <dir>` | Write one file per emoji. |
| `--size <px>` | Drawing resolution (default 512). |

Exit code 1 on any error, with the reason on stderr — including a link to
request an emoji that is not supported yet.
