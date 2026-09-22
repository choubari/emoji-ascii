# emoji-ascii

Turn emoji into ASCII art — in the browser, in Node, or baked into your build.

```
👀  ->        ao*MMMMMMMMM#*ok            h**MMMMMMMMMM*o
           h*MMMMMWWWWWWWMMMMM#o       a*MMMMMMWWWWWWMMMMMMob
        koMMMMW88%BBBBBBBB%8&WMMM#a  oMMMMW&8%BBBBBBBB%8&WMMM#a
```

## Why the split

| Package | What it is |
| --- | --- |
| [`@choubari/emoji-ascii`](packages/core) | The engine. Pixels in, characters out. Zero dependencies, no DOM required. |
| [`@choubari/emoji-ascii-react`](packages/react) | `<EmojiAscii>`, `<AsciiArtView>`, `useEmojiAscii`. |
| [`@choubari/emoji-ascii-cli`](packages/cli) | `emoji-ascii` on the command line, and the way to pre-bake art at build time. |
| [`apps/web`](apps/web) | The demo site: search, tune, copy. Deploys to Cloudflare Pages. |

The core knows nothing about emoji fonts, canvases or React — it takes RGBA
pixels. Everything else is a rasterizer feeding it. That is what lets the same
conversion run in a browser, in a build script, and (later) over animation
frames without forking the logic.

## Quick start

```bash
npx @choubari/emoji-ascii-cli 👀 --quality detailed --color original
```

```tsx
import { EmojiAscii } from "@choubari/emoji-ascii-react";

<EmojiAscii emoji="👀" quality="detailed" color="original" className="w-64" />;
```

```ts
import { rasterToAscii } from "@choubari/emoji-ascii";
import { rasterizeEmoji } from "@choubari/emoji-ascii/browser";

const art = rasterToAscii(await rasterizeEmoji("📦"), { columns: 80 });
console.log(art.text);
```

## Options

Every knob lives on one options object, shared by all three packages.

| Option | Default | What it does |
| --- | --- | --- |
| `columns` | `64` | Output width in characters. The real quality dial. |
| `quality` | `'balanced'` | Shorthand for a `columns` + `ramp` pair: `compact`, `balanced`, `detailed`. |
| `ramp` | `'standard'` | `blocks`, `standard`, `detailed`, `minimal`, `binary`, `dots`, or your own string, lightest character first. |
| `color` | `'none'` | `'none'`, `'original'`, or `{ mono: '#ff5c5c' }`. |
| `invert` | `false` | Off maps bright pixels to dense glyphs (light-on-dark). On flips it. |
| `charAspect` | `0.5` | Width/height of one character cell. Monospace glyphs are ~2x tall. |
| `alphaThreshold` | `0.35` | Alpha below which a cell is left blank. This is what keeps emoji silhouettes clean. |
| `gamma`, `contrast`, `brightness` | `1`, `1`, `0` | Fine tune. Applied in that order to luminance. |

### The `invert` trap

Dense characters look *bright* on a dark background and *dark* on a light one.
So one piece of art cannot be correct in both themes — render twice and swap
with CSS. `scripts/bake-portfolio.mjs` shows the pattern.

## Rendering

`rasterToAscii` returns a grid, not a string, so the same conversion can be
rendered several ways:

- `art.text` — plain text, for a clipboard
- `toHtml(art)` — colored `<span>`s, runs coalesced
- `toAnsi(art)` — 24-bit terminal color
- `art.cells` — `{ char, color }` per cell, if you want a canvas or WebGL renderer

## Consistency

Emoji art comes from [Twemoji](https://github.com/jdecked/twemoji) (CC-BY 4.0),
pinned to one version, so the same emoji produces the same art on every machine
and in every browser. Pass `source: 'system'` to use the visitor's own emoji
font instead.

## Development

```bash
pnpm install
pnpm build              # packages, then the web app, in dependency order
pnpm test               # core unit tests
pnpm --filter @choubari/emoji-ascii-web dev
```

### Baking art into another project

To use the art somewhere without adding a dependency, generate a standalone
TypeScript module — no canvas, no network, no runtime cost:

```bash
node scripts/bake.mjs ./ascii-emoji.ts 👀 ✨ 📦 --columns 48
```

### The demo site

`apps/web` is a static Vite build with no server. It ships a prebuilt search
index of 1,749 emoji — every entry filtered against the SVGs Twemoji actually
ships, so the site can never offer art it cannot render. Regenerate it when
Twemoji moves:

```bash
pnpm --filter @choubari/emoji-ascii-web index
```

Every setting lives in the URL, so any result is a shareable link:
`/?e=📦&c=100&r=blocks&col=original`.

**Cloudflare Pages**

| Setting | Value |
| --- | --- |
| Build command | `pnpm install && pnpm build` |
| Output directory | `apps/web/dist` |

## Roadmap

- [x] Static emoji → ASCII, mono and original color
- [x] Web app: search by name or emoji, tune, copy
- [ ] `<ASCIIAnimation>` over a folder of frames
- [ ] 3D

## License

MIT for the code. Twemoji artwork is CC-BY 4.0 and must be attributed.
