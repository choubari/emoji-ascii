// The React side of the fit test: rendered on the server, hydrated in the browser.
import { createElement as h, useEffect, useState } from 'react';
import { AsciiArtView, AsciiPlayer, EmojiAscii, EmojiAsciiAnimation } from '../../dist/react/index.js';

const box = (id, style, child) => h('section', { id, key: id, style: { margin: 20 } }, h('div', { className: 'outer', style }, child));
const narrow = { width: 85 };

/** Starts with fluid off; the test turns it on, which swaps the <pre>. */
function Toggle({ animation }) {
  const [fluid, setFluid] = useState(false);
  useEffect(() => {
    window.makeFluid = () => setFluid(true);
  }, []);
  return h(AsciiPlayer, { animation, fluid, fontSize: '4px' });
}

export function App({ art, animation }) {
  return h('div', null, [
    box('view', narrow, h(AsciiArtView, { art })),
    box('player', narrow, h(AsciiPlayer, { animation })),
    box('emoji', narrow, h(EmojiAscii, { emoji: '🦊', columns: 48, color: 'original' })),
    box('anim', narrow, h(EmojiAsciiAnimation, { emoji: '🚀', columns: 48, effect: 'bounce', frames: 8, fps: 30 })),
    // A parent with a height: the art fits it, not just the width.
    box('short', { width: 200, height: 60 }, h(AsciiArtView, { art, style: { height: '100%' } })),
    box('resize', narrow, h(AsciiArtView, { art })),
    box('hidden', { width: 85, display: 'none' }, h(AsciiArtView, { art })),
    // Fluid off keeps the plain fixed-size text.
    box('fixed', narrow, h(AsciiArtView, { art, fluid: false, fontSize: '4px' })),
    box('toggle', narrow, h(Toggle, { animation })),
  ]);
}
