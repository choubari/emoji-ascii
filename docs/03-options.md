# Options

Every entry point takes the same options. All are optional.

## Size

| Option | Default | |
| --- | --- | --- |
| `columns` | `64` | Output width in characters. The resolution dial. Rows follow from the emoji's shape. |
| `charAspect` | `0.5` | Width ÷ height of one character cell. `0.5` matches a monospace font at `line-height: 2ch`, which every component uses. |

## Characters

| Option | Default | |
| --- | --- | --- |
| `mode` | `'shape'` | How characters are chosen — see below. |
| `charset` | `'standard'` | Characters `shape` mode may use: `standard`, `full`, `symbols`, `lines`, `alnum`, or any string of printable ASCII. |
| `ramp` | `'standard'` | Characters ordered light to dense: `standard`, `detailed`, `soft`, `blocks`, `minimal`, `binary`, `dots`, or your own. Used by `ramp` mode, and by `shape` mode for flat areas. |
| `dither` | `'none'` | `floyd-steinberg`, `atkinson` or `ordered`, for `ramp`, `braille` and `quadrants`. Braille uses `atkinson` unless told otherwise. |

**Modes**

- `shape` — each cell gets the glyph whose shape matches its contents.
  Edges become `/ \ | _ ( )`. The best-looking ASCII.
- `ramp` — classic: each cell's ink picks a character along `ramp`.
- `braille` — 2×4 dots per character (`⣿⡇⠶`). The most resolution.
- `quadrants` — 2×2 blocks per character (`▛▟▚`). Crisp and chunky.

## Drawing

| Option | Default | |
| --- | --- | --- |
| `fill` | `0.6` | How much shading is drawn, 0–1. `0` leaves the outline only. Keep it below `edges` so inner outlines stay visible. |
| `edges` | `0.9` | Strength of the outline traced along the silhouette and color boundaries, 0–1. |
| `detail` | `0.6` | Local contrast, 0–2. Raise it to pull out small features. |
| `depth` | `0.4` | Fake 3D lighting from the top left, 0–1. `0` keeps flat emoji colors. |
| `sharpness` | `1.8` | How decisively `shape` mode commits to a stroke, 1–4. |
| `rotate` | `0` | Turn the emoji counter-clockwise, in degrees. It is scaled to keep its corners in frame. |
| `normalize` | `true` | Stretch the emoji's own brightness range over the ramp. Off keeps pale emoji pale. |
| `alphaThreshold` | `0.08` | Coverage below which a sample counts as empty. |
| `gamma`, `contrast`, `brightness` | `1`, `1`, `0` | Fine-tuning, applied after everything above. |

## Color

| Option | Default | |
| --- | --- | --- |
| `color` | `'none'` | `'none'` (plain text — color it with CSS), `'original'` (each character takes the emoji's color there), or `{ mono: '#4d7cff' }`. |
| `invert` | `false` | Off: bright parts get dense glyphs (light text on a dark page). On: dark parts do (dark text on a light page). |
| `onLight` | `false` | With `color: 'original'` on a light page: darkens colors too pale to read there to at least ~3.5:1 contrast. Shading is kept, and colors stay vivid (yellow turns amber). On whenever `invert` is. |
| `saturation` | `1` | With `color: 'original'`: how vivid the colors are. `0` is grey, up to `2` is punchier. |

> Dense glyphs look **bright** on a dark background and **dark** on a light
> one. If your site has both themes, render twice and swap with CSS — the
> `bake` script emits both variants for exactly this reason.

## Loading

| Option | Default | |
| --- | --- | --- |
| `size` | `512` | Pixels the emoji is drawn at before conversion. Needs to exceed `columns × 4`. |
| `source` | `'twemoji'` | `'system'` draws with the visitor's own emoji font (browsers only; varies by OS). |
| `resolveUrl` | — | `(emoji) => url` to serve the artwork from your own host. |
| `fetch` | global `fetch` | A custom fetch, e.g. with caching. |

Animation options are in [Animation](./04-animation.md), scene options in
[Scenes](./05-scenes.md).
