# Changelog

## 0.4.0 — 2026-12-29

### Features
- Python package that runs the CLI (#13)

### Fixes
- keep art inside its box when the browser enforces a minimum font size (#12)

## 0.3.0 — 2026-12-08

### Features
- readable emoji on light pages, studio tabs and a stop button (#11)

## 0.2.0 — 2026-12-04

A rebuilt engine, animation, and a studio.

### Engine
- Shape-matched glyphs: cells with an edge get the ASCII character whose shape follows it.
- Outlines traced on alpha, luminance and color, normalized separately so small interior features (a flag's star) survive.
- Per-emoji tone mapping, local contrast (`detail`), fake 3D lighting (`depth`), `rotate`.
- New modes: `braille` (2×4 dots) and `quadrants` (2×2 blocks); dithering for ramp-based modes.
- Fixed: art was stretched ~20% vertically by `line-height: 1` in the React view.

### Emoji-only API
- `emojiToAscii`, `emojiToAnimation`, `loadEmoji`, `isEmoji`.
- One error type, `EmojiAsciiError`, with `NOT_AN_EMOJI`, `UNSUPPORTED_EMOJI` (with a prefilled request link) and `LOAD_FAILED`.
- The same API in Node, via the `node` export condition and optional `@resvg/resvg-js`.

### Animation and scenes
- 15 looping effects: float, bounce, pulse, spin, wobble, sway, wave, fly, trail, shimmer, scan, sparkle, stars, glitch, reveal.
- `playAscii` player, `<emoji-ascii>` web component, React `EmojiAsciiAnimation`, `AsciiPlayer`, `EmojiAsciiScene`.
- Scenes: live starfield, ambient waves and cursor ripples behind an emoji.

### Correctness
- No frame of any motion effect crops the emoji: one zoom, measured over the whole loop.
- Exact 1:2 cells via `line-height: 2ch` in every component, so art never stretches in any font; braille keeps its proportions.
- `onLight`: with original colors on a light page, pale colors are darkened (kept saturated, yellows warmed to amber) so they read.
- Invalid `mode` or `dither` throws instead of rendering something else.

### Tooling
- Crash test over the full Unicode emoji set.
- The studio: live tuning with code generation for HTML, React, Next.js, JavaScript and the CLI; parallel rendering; gallery; docs with "Copy page as Markdown".
- Runnable examples for React, plain JavaScript, Next.js (Server Components) and Node, all built and checked against the library.

## 0.1.0

Initial brightness-ramp converter, React bindings and CLI.
