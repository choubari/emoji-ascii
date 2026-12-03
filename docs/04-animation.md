# Animation

Any emoji animates. Pick one or more effects; every effect loops seamlessly,
so the last frame flows straight back into the first.

```ts
import { emojiToAnimation } from 'emoji-ascii';
import { playAscii } from 'emoji-ascii/browser';

const animation = await emojiToAnimation('🇲🇦', { effect: 'wave', color: 'original' });
playAscii(document.querySelector('pre'), animation);
```

```html
<emoji-ascii emoji="🇲🇦" effect="wave" color="original"></emoji-ascii>
```

## Effects

| Effect | Kind | | |
| --- | --- | --- | --- |
| `float` | motion | Drifts gently up and down. | [Try 🎈](https://ascii.choubari.com/?e=%F0%9F%8E%88&fx=float&col=original) |
| `bounce` | motion | Hops, squashing on each landing. | [Try 🏀](https://ascii.choubari.com/?e=%F0%9F%8F%80&fx=bounce&col=original) |
| `pulse` | motion | Beats like a heart. | [Try ❤️](https://ascii.choubari.com/?e=%E2%9D%A4%EF%B8%8F&fx=pulse&col=original) |
| `spin` | motion | Turns around its vertical axis, like a coin. | [Try 🪙](https://ascii.choubari.com/?e=%F0%9F%AA%99&fx=spin&col=original) |
| `wobble` | motion | Rocks side to side from its base. | [Try 👋](https://ascii.choubari.com/?e=%F0%9F%91%8B&fx=wobble&col=original) |
| `sway` | motion | Ripples sideways, like heat haze or a flame. | [Try 🔥](https://ascii.choubari.com/?e=%F0%9F%94%A5&fx=sway&col=original) |
| `wave` | motion | Waves like a flag on a pole, folds catching the light. | [Try 🇲🇦](https://ascii.choubari.com/?e=%F0%9F%87%B2%F0%9F%87%A6&fx=wave&col=original) |
| `fly` | motion | Cruises back and forth along `direction`. | [Try 🚀](https://ascii.choubari.com/?e=%F0%9F%9A%80&fx=fly+trail&col=original) |
| `trail` | light | A flickering exhaust trail behind it, opposite `direction`. | [Try 🚀](https://ascii.choubari.com/?e=%F0%9F%9A%80&fx=fly+trail&col=original) |
| `shimmer` | light | A highlight sweeps diagonally across. | [Try 💎](https://ascii.choubari.com/?e=%F0%9F%92%8E&fx=shimmer&col=original) |
| `scan` | light | A bright scanline travels down. | [Try 👾](https://ascii.choubari.com/?e=%F0%9F%91%BE&fx=scan&col=original) |
| `sparkle` | characters | Glints flicker along the outline. | [Try ⭐](https://ascii.choubari.com/?e=%E2%AD%90&fx=sparkle&col=original) |
| `stars` | characters | A twinkling starfield fills the empty space. | [Try 🌙](https://ascii.choubari.com/?e=%F0%9F%8C%99&fx=stars&col=original) |
| `glitch` | characters | Corrupted glyphs and occasional row tears. | [Try 🤖](https://ascii.choubari.com/?e=%F0%9F%A4%96&fx=glitch&col=original) |
| `reveal` | characters | Draws itself in, holds, then dissolves. | [Try 🦊](https://ascii.choubari.com/?e=%F0%9F%A6%8A&fx=reveal&col=original) |

**Motion** effects move the emoji *before* it is converted, so outlines stay
crisp in every frame instead of smearing. **Light** effects change the ink
but keep the shape. **Character** effects act on the finished grid.

Effects combine: `['fly', 'trail', 'stars']`, `['pulse', 'sparkle']`,
`['wave', 'shimmer']`.

## Options

| Option | Default | |
| --- | --- | --- |
| `effect` | `'float'` | One effect or an array. |
| `frames` | `40` | Frames in one loop. More is smoother and longer. |
| `fps` | `16` | Playback rate. 40 frames at 16 fps is a 2.5 s loop. |
| `intensity` | `1` | Strength of every effect, 0–2. |
| `direction` | `45` | Heading for `fly` and `trail`, in degrees: 0 is right, 90 is up. 45 suits emoji drawn flying up-right, like 🚀. |
| `seed` | `1` | Changes the random pattern of `sparkle`, `stars` and `glitch`. |

All [drawing options](./03-options.md) apply too.

## Recipes

| Look | Options |
| --- | --- |
| Rocket launch | `{ effect: ['fly', 'trail', 'stars'] }` |
| Waving flag | `{ effect: 'wave', color: 'original' }` |
| Heartbeat | `{ effect: ['pulse', 'sparkle'], color: 'original' }` |
| Coin flip | `{ effect: 'spin', frames: 36 }` |
| Campfire | `{ effect: ['sway', 'sparkle'], color: 'original' }` |
| Boot screen | `{ effect: ['reveal', 'scan'], mode: 'braille' }` |

## Playing frames

`emojiToAnimation` computes every frame up front, so playback only swaps
strings. `playAscii(element, animation, options)` plays into any element and
returns a controller:

```ts
const player = playAscii(pre, animation, { fps: 30, loop: true });
player.pause();
player.seek(10);
player.play();
player.destroy();
```

| Player option | Default | |
| --- | --- | --- |
| `fps` | the animation's | Override the playback rate. |
| `loop` | `true` | Stop on the last frame when off. |
| `autoplay` | `true` | |
| `respectReducedMotion` | `true` | Show the first frame only to visitors who asked for less motion. |
| `pauseOffscreen` | `true` | Stop drawing while scrolled out of view. |

## Shipping frames to a website

Compute once — at build time, or with the CLI — and ship plain strings:

```bash
npx emoji-ascii-cli 🚀 --animate fly,trail -c 72 -f json > rocket.json
```

```ts
import { playAscii } from 'emoji-ascii/browser';
import rocket from './rocket.json';

playAscii(document.querySelector('pre'), rocket);
```

`animationToText(animation)` produces the same `{ fps, frames }` shape in
code; `animationToText(animation, { html: true })` keeps colors as HTML.
