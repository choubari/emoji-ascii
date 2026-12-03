# FAQ

## Can I convert a photo, logo or SVG?

No. emoji-ascii only converts emoji. The engine's tone mapping, edge tracing
and shading are tuned for emoji artwork, and passing anything else fails with
`NOT_AN_EMOJI`.

## An emoji says "not supported yet". Why?

It has no artwork yet — almost always because it is newer than the pinned
[Twemoji](https://github.com/jdecked/twemoji) version. The error's `issueUrl`
(and the studio's button) opens a prefilled GitHub issue. Nothing is listed by
hand, so once artwork exists it works without code changes.

## Why does my art look stretched?

The art is computed for character cells exactly twice as tall as they are
wide. The components set `line-height: 2ch` — `ch` is one glyph's width in
the element's own font, so the cell is exactly 1:2 in any monospace font.

If you render `art.text` yourself, use a monospace font with
`line-height: 2ch` and `white-space: pre`. If you must use another line
height, pass `charAspect: glyphWidth / lineHeight` instead — for example
`0.6 / 1.2 = 0.5` for most monospace fonts at `line-height: 1.2`.

## The art is invisible on my light page

Dense glyphs look bright on dark backgrounds. On a light background, set
`invert: true` so dark parts of the emoji get the dense glyphs.

## Is it fast enough for live use?

Converting an emoji at 64 columns takes a few tens of milliseconds; a 48-frame
motion loop under a second. Animations are computed once and then only swap
strings. For many emoji on one page, precompute at build time (see
[Next.js](./02-usage.md#next-js-app-router)) or with the CLI.

## Does it work offline or behind a strict CSP?

Artwork is fetched from jsDelivr by default. Self-host the Twemoji SVGs and
pass `resolveUrl`, or precompute the art at build time so pages make no
requests at all.

## Is it accessible?

The components set `role="img"` with an `aria-label` and hide the character
grid from screen readers. Animations respect `prefers-reduced-motion` and
pause off-screen.

## What is the license?

The code is MIT. The emoji artwork is Twemoji, © Twitter and contributors,
licensed [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/): credit it
where the art appears, e.g. "Emoji artwork: Twemoji, CC-BY 4.0".
