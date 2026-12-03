import { animationToText, emojiToAnimation } from 'emoji-ascii';
import { AsciiPlayer } from 'emoji-ascii/react';

export default async function Rocket() {
  const animation = await emojiToAnimation('🚀', { columns: 64, effect: ['fly', 'trail'] });
  // Plain strings cross the server/client boundary: small and fast.
  return <AsciiPlayer animation={animationToText(animation)} aria-label="A rocket flying" style={{ width: 420, maxWidth: '100%' }} />;
}
