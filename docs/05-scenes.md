# Scenes

A scene is an ASCII hero section: an emoji (still or animated) over a
background that is drawn live, fills its box, reflows on resize and reacts
to the pointer.

```html
<emoji-ascii
  emoji="🚀"
  effect="fly trail"
  background="stars waves ripple"
  style="height: 360px; color: #8b3a2f"
></emoji-ascii>
```

```tsx
import { EmojiAsciiScene } from 'emoji-ascii/react';

<EmojiAsciiScene
  emoji="🚀"
  effect={['fly', 'trail']}
  background={['stars', 'waves', 'ripple']}
  position={[0.4, 0.55]}
  style={{ height: 360 }}
/>
```

```ts
import { mountEmojiScene } from 'emoji-ascii/browser';

const scene = await mountEmojiScene(document.querySelector('#hero'), {
  emoji: '🚀',
  effect: ['fly', 'trail'],
  background: ['stars', 'ripple'],
});
scene.update({ emoji: '🛸' });
scene.destroy();
```

**Give the container a height.** The scene measures its font and box, picks
the number of columns and rows itself, and sizes the emoji from `scale`.

## Options

| Option | Default | |
| --- | --- | --- |
| `background` | `['stars']` | Any of `stars` (twinkling), `waves` (slow ambient ripples), `ripple` (rings out from the pointer). |
| `scale` | `0.8` | Emoji height as a fraction of the scene height. |
| `position` | `[0.5, 0.5]` | Emoji centre, as fractions of width and height. |
| `backgroundRamp` | `' .:-=+'` | Characters for the background, lightest first. |
| `maxColumns` | `220` | Caps the grid on very wide screens. |
| `effect` | none | Any [effects](./04-animation.md) for the emoji itself. |

Every drawing and color option applies to the emoji. On the web component,
`position` is two numbers: `position="0.4 0.55"`.

## Styling

The scene inherits `font` and `color` from its container. It draws two
layers you can style separately:

```css
.hero { font: 10px 'JetBrains Mono', monospace; color: #8b3a2f; }
/* Any line height works: a scene measures its font and draws for it. */
.hero .emoji-ascii-background { color: #9a8f86; }
/* With the web component, the layers are shadow parts: */
emoji-ascii::part(background) { color: #9a8f86; }
emoji-ascii { --emoji-ascii-background-opacity: 0.5; --emoji-ascii-font-size: 10px; }
```

The scene stops drawing while off-screen and shows a single still frame to
visitors who prefer reduced motion.
