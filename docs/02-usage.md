# Usage

One package, four entry points. Pick the one that matches where your code runs.

| Import | What you get | Needs |
| --- | --- | --- |
| `emoji-ascii` | `emojiToAscii`, `emojiToAnimation`, output helpers. | nothing (Node needs `@resvg/resvg-js`) |
| `emoji-ascii/element` | The `<emoji-ascii>` web component. | a browser |
| `emoji-ascii/react` | React components and a hook. | React 18+ |
| `emoji-ascii/browser` | `playAscii`, `fitAscii` and `mountEmojiScene`. | a browser |

From Python, see [Python](./08-python.md).

## Plain HTML, Vue, Svelte, Astro, Angular

The web component works anywhere HTML does.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/emoji-ascii@0/dist/element.js"></script>

<emoji-ascii emoji="🚀" effect="fly trail" color="original" style="width: 480px"></emoji-ascii>
```

With a bundler, `import 'emoji-ascii/element'` once instead of the script tag.

Every [option](./03-options.md) is an attribute, in kebab-case:
`on-light`, `alpha-threshold`, `char-aspect`. Lists (`effect`,
`background`) are space-separated. Boolean attributes (`invert`,
`on-light`, `normalize`) are on when present; write `normalize="false"` to
turn one off. The art fits the element's width, and its height too if you
give it one. It pauses while scrolled off-screen, and shows a still frame to
visitors who prefer reduced motion.

Events: `render` when drawn, `error` (with an `EmojiAsciiError` as `detail`)
when the emoji cannot be drawn. The element's `data-state` is `loading`,
`ready`, `unsupported` or `error`, for styling.

## React

```tsx
import { EmojiAscii, EmojiAsciiAnimation, EmojiAsciiScene } from 'emoji-ascii/react';

<EmojiAscii emoji="🦊" color="original" style={{ width: 420 }} />
<EmojiAsciiAnimation emoji="🪙" effect="spin" style={{ width: 420 }} />
<EmojiAsciiScene emoji="🚀" effect={['fly', 'trail']} background={['stars', 'ripple']} style={{ height: 360 }} />
```

The art fits the wrapper's width, and its height too if you give it one
(`fluid`, on by default; turn it off to use a fixed `fontSize`). It keeps that
size on phones that enforce a minimum font size.

These render nothing on the server and draw in the browser. To have the art
in the server HTML instead, use the Next.js pattern below.

## Next.js (App Router)

Compute the art in a Server Component, at build time. The page ships plain
text — no canvas, no network request, no layout shift.

```tsx
// app/fox.tsx — a Server Component
import { emojiToAscii } from 'emoji-ascii';
import { AsciiArtView } from 'emoji-ascii/react';

export default async function Fox() {
  const art = await emojiToAscii('🦊', { columns: 48, color: 'original' });
  return <AsciiArtView art={art} />;
}
```

For an animation, compute the frames on the server and play them on the
client with `AsciiPlayer`:

```tsx
import { animationToText, emojiToAnimation } from 'emoji-ascii';
import { AsciiPlayer } from 'emoji-ascii/react';

export default async function Rocket() {
  const animation = await emojiToAnimation('🚀', { effect: ['fly', 'trail'] });
  return <AsciiPlayer animation={animationToText(animation)} />;
}
```

Server rendering draws emoji with [resvg](https://github.com/yisibl/resvg-js),
an optional dependency. Install it and keep it out of the bundle:

```bash
npm i emoji-ascii @resvg/resvg-js
```

```js
// next.config.js
module.exports = { serverExternalPackages: ['@resvg/resvg-js'] };
```

## Vanilla JavaScript

```ts
import { emojiToAscii, emojiToAnimation, toHtml } from 'emoji-ascii';
import { playAscii } from 'emoji-ascii/browser';

const art = await emojiToAscii('🦊', { color: 'original' });
document.querySelector('#still').innerHTML = toHtml(art);

const animation = await emojiToAnimation('🇲🇦', { effect: 'wave', color: 'original' });
playAscii(document.querySelector('#flag'), animation);
```

Give the element `font-family: monospace` — a `<pre>` is ideal. To fit it to
its parent, call `fitAscii`:

```ts
import { fitAscii } from 'emoji-ascii/browser';

fitAscii(pre, animation); // anything with `columns` and `rows`
```

It draws the text at a normal font size and scales it to the parent's width,
and its height if the parent has one. Otherwise set `line-height: 2ch;
white-space: pre` yourself and pick a font size. See
[the line height note](./10-faq.md#why-does-my-art-look-stretched).

## Node scripts

Same API. Install the optional renderer:

```bash
npm i emoji-ascii @resvg/resvg-js
```

```ts
import { emojiToAscii, toAnsi } from 'emoji-ascii';

console.log(toAnsi(await emojiToAscii('🦊', { color: 'original' })));
```

## Terminal

No install:

```bash
npx emoji-ascii-cli 🦊 --color original
npx emoji-ascii-cli 🇲🇦 --animate wave --color original
```

See [CLI](./07-cli.md).
