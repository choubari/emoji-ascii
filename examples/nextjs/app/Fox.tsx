import { emojiToAscii } from 'emoji-ascii';
import { AsciiArtView } from 'emoji-ascii/react';

export default async function Fox() {
  const art = await emojiToAscii('🦊', { columns: 48, color: 'original' });
  return <AsciiArtView art={art} aria-label="A fox, drawn in ASCII" style={{ width: 360, maxWidth: '100%' }} />;
}
