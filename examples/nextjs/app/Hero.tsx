'use client';

import { EmojiAsciiScene } from 'emoji-ascii/react';

export default function Hero() {
  return (
    <EmojiAsciiScene
      emoji="🚀"
      effect={['fly', 'trail']}
      background={['stars', 'waves', 'ripple']}
      position={[0.4, 0.55]}
      style={{ height: 360, fontSize: 10, color: 'var(--accent)' }}
      aria-label="An ASCII rocket climbing through a starfield that ripples around the cursor"
    />
  );
}
