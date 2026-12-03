# Introduction

**emoji-ascii** turns emoji into ASCII art — still or animated — for websites,
apps and terminals. It has no dependencies, works in any framework (or none),
and runs in browsers and in Node.

```
                  ________
            _,adI]]======]IIhnc_
         _af]==================[?w_
       jd]========================[h,
     |d]============================[%,
    j]================================?L
   j]========j*=c!========|a=%z========[L
  i]========d`   l!======|f   'L=======-[L
  8=========]    !L======dL    [=======--1
 |h=========1,   J========L   |C=======--!L
 [===========[hnf==========]nY]=======----L
 [====================================----}
 [L======1""""^==+wwxxxxwww==^""""L===---iL
  L======1  qnaaa,,,____,,,aaaqp  ]==----d`
  ?p=====[,  "%qj++++++++++|j#"  |]=----|L
   l;=====?c    '"^Y====Y^"`    j]=----|C
    ?p=====!h,                ,dl=----|C
     '%;=====!?n,_        _,af!=----|a`
       ?%,=======!IYhnn^YI]==-----|a"
         '%q_------------------|af`
            '"%w|__------__ja*"`
                  '""""""``
```

## Emoji only

The library converts **emoji**, and only emoji. Text, photos, logos and SVG
files are out of scope: the drawing engine is tuned for emoji artwork (flat
shapes, bold outlines, a handful of colors), and every emoji is drawn from the
same pinned [Twemoji](https://github.com/jdecked/twemoji) artwork so results
are identical on every machine.

Pass anything that is not a single emoji and you get a clear
`NOT_AN_EMOJI` error rather than a strange picture.

## New emoji

Unicode adds emoji every year. Nothing in this library lists emoji by hand:
any valid emoji is accepted, and its artwork is fetched by codepoint. When an
emoji is too new to have artwork yet, you get an `UNSUPPORTED_EMOJI` error
carrying a link that opens a prefilled GitHub issue — the studio shows the
same link. Once Twemoji draws it, it works with no change to your code.

## Quick start

```bash
npm i emoji-ascii
```

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/emoji-ascii@0/dist/element.js"></script>
<emoji-ascii emoji="🦊" color="original" style="width: 420px"></emoji-ascii>
```

```ts
import { emojiToAscii } from 'emoji-ascii';

const art = await emojiToAscii('🦊', { columns: 48 });
console.log(art.text);
```

Or try every option live in the [studio](https://ascii.choubari.com), which writes the code for you.

## What makes it look good

Most converters average each character cell's brightness and look it up in a
ramp like ` .:-=+*#%@`. Emoji are flat, bright cartoons, so that turns a
smiley into a slab of `#` with its eyes and mouth gone. This engine:

- **matches glyph shapes** — every printable ASCII character's shape was
  measured, and cells with an edge get the glyph whose ink follows it (`/`,
  `\`, `|`, `_`, `(`, `L`, `d`);
- **traces outlines** on brightness, transparency *and* color, so a green
  star on a red flag shows even though both are equally bright;
- **maps tone** per emoji, so its own brightness range uses the full ramp;
- **adds depth**, lighting the silhouette as if it were a rounded surface.

Next: [Usage](./02-usage.md).
