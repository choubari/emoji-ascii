# API reference

## `emoji-ascii`

### `emojiToAscii(emoji, options?) → Promise<AsciiArt>`

Convert one emoji. Takes every [drawing](./03-options.md) and loading option.

### `emojiToAnimation(emoji, options?) → Promise<AsciiAnimation>`

Render a looping animation. Takes every [animation](./04-animation.md),
drawing and loading option.

### `loadEmoji(emoji, options?) → Promise<Raster>`

Fetch and draw an emoji's artwork, returning its pixels. Memoized per emoji
and size. Useful when converting the same emoji many times with different
options (`rasterToAscii`, `animateRaster` take its result).

### `isEmoji(text) → boolean`, `assertEmoji(text) → string`

Whether `text` is exactly one emoji — flags, keycaps, ZWJ sequences and skin
tones included. `assertEmoji` throws `NOT_AN_EMOJI` instead of returning false.

### `EmojiAsciiError`

The only error the emoji functions throw.

```ts
try {
  await emojiToAscii(input);
} catch (error) {
  if (error instanceof EmojiAsciiError) {
    error.code; // 'NOT_AN_EMOJI' | 'UNSUPPORTED_EMOJI' | 'LOAD_FAILED'
    error.emoji;
    error.issueUrl; // a prefilled "please support this emoji" issue
  }
}
```

| Code | Meaning |
| --- | --- |
| `NOT_AN_EMOJI` | Not a single emoji: text, several emoji, an image path… |
| `UNSUPPORTED_EMOJI` | A real emoji without artwork yet — usually brand new. |
| `LOAD_FAILED` | The artwork could not be fetched or drawn: offline, blocked, CSP. Not cached, so a retry can succeed. |

### Output

| Function | Returns |
| --- | --- |
| `art.text` | Plain text, newline-separated, trailing spaces trimmed. |
| `toHtml(art)` | HTML with colored `<span>`s; runs of one color share a span. |
| `toAnsi(art)` | 24-bit terminal color escapes. |
| `art.cells` | `{ char, color? }[][]` — render to canvas, WebGL, anything. |
| `animationToText(anim, { html? })` | `{ fps, frames: string[] }`, compact JSON for shipping. |

### Types

```ts
interface AsciiArt { columns: number; rows: number; cells: Cell[][]; text: string }
interface Cell { char: string; color?: string }
interface AsciiAnimation { fps: number; columns: number; rows: number; frames: AsciiArt[] }
```

### Constants

`EFFECTS`, `EFFECT_INFO` (one-line descriptions), `RAMPS`, `CHARSETS`,
`QUALITY_PRESETS`, `TWEMOJI_VERSION`, `REPOSITORY_URL`.

### Lower level

`rasterToAscii(raster, options)` and `animateRaster(raster, options)` convert
pixels from `loadEmoji`. `twemojiUrl(emoji)` and `twemojiCodepoints(emoji)`
give the artwork's address. `emojiRequestUrl(emoji)` builds the request link.

## `emoji-ascii/browser`

### `playAscii(element, animation, options?) → Player`

See [playing frames](./04-animation.md#playing-frames).

### `fitAscii(element, { columns, rows }) → stop()`

Fits the art in `element` to its parent: the parent's width, and its height
when it has one. Draws at a normal font size and scales with a CSS transform,
so a minimum font size cannot enlarge it. The components and `<emoji-ascii>`
already do this. `asciiFrameStyle(grid)` and `asciiTextStyle(grid)` are the
styles it applies, for server-rendered markup.

### `mountEmojiScene(container, options) → Promise<Scene>`

See [Scenes](./05-scenes.md). `scene.update(patch)`, `scene.destroy()`.

## `emoji-ascii/element`

Registers `<emoji-ascii>` on import. `defineEmojiAscii(tag)` registers it
under another name too. `EmojiAsciiElement` is the class.

## `emoji-ascii/react`

| Export | |
| --- | --- |
| `<EmojiAscii emoji … />` | A still, drawn in the browser. `fallback`, `errorFallback` props. |
| `<EmojiAsciiAnimation emoji … />` | An animation, drawn in the browser. |
| `<EmojiAsciiScene emoji … />` | A live scene. `onError` prop. |
| `<AsciiArtView art />` | Renders an `AsciiArt` you already have. Server-component friendly. |
| `<AsciiPlayer animation />` | Plays frames you already have; server-renders the first one. |
| `useEmojiAscii(emoji, options)` | `{ art, loading, error }`. |

Components that draw in the browser are marked `'use client'`.
