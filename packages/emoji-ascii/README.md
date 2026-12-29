# emoji-ascii

Turn any emoji into ASCII art — still or animated — in any framework, in Node,
or in your terminal. Zero dependencies.

**[Studio](https://ascii.choubari.com)** — tune it live and copy the code ·
**[Docs](https://ascii.choubari.com/docs)** ·
**[GitHub](https://github.com/choubari/emoji-ascii)**

```bash
npm i emoji-ascii
```

## Any framework, or none

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/emoji-ascii@0/dist/element.js"></script>
<emoji-ascii emoji="🚀" effect="fly trail" color="original" style="width: 420px"></emoji-ascii>
```

## React

```tsx
import { EmojiAscii, EmojiAsciiAnimation, EmojiAsciiScene } from 'emoji-ascii/react';

<EmojiAscii emoji="🦊" color="original" />
<EmojiAsciiAnimation emoji="🇲🇦" effect="wave" color="original" />
<EmojiAsciiScene emoji="🚀" effect={['fly', 'trail']} background={['stars', 'ripple']} style={{ height: 360 }} />
```

## JavaScript and Node

```ts
import { emojiToAscii, emojiToAnimation } from 'emoji-ascii';
import { playAscii } from 'emoji-ascii/browser';

const art = await emojiToAscii('🦊', { columns: 48 });
console.log(art.text);

playAscii(document.querySelector('pre')!, await emojiToAnimation('🪙', { effect: 'spin' }));
```

In Node (scripts, Next.js server components), also install the optional
renderer: `npm i @resvg/resvg-js`.

From Python: `pip install emoji-ascii` ([docs](https://ascii.choubari.com/docs/python)).

## Emoji only

Only emoji are supported — not text, photos or SVG. Emoji without artwork yet
(brand-new ones) fail with `EmojiAsciiError` code `UNSUPPORTED_EMOJI`, whose
`issueUrl` opens a prefilled request.

## License

MIT. Emoji artwork: [Twemoji](https://github.com/jdecked/twemoji), CC-BY 4.0 —
credit it where the art appears.
