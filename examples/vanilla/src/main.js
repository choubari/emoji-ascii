import 'emoji-ascii/element';
import { EmojiAsciiError, emojiToAnimation, emojiToAscii, toHtml } from 'emoji-ascii';
import { playAscii } from 'emoji-ascii/browser';

async function main() {
  const still = await emojiToAscii('🦊', { columns: 48, color: 'original' });
  document.querySelector('#still').innerHTML = toHtml(still);

  const anim = await emojiToAnimation('🪙', { columns: 48, effect: 'spin', color: 'original' });
  playAscii(document.querySelector('#anim'), anim);

  // Every failure is an EmojiAsciiError with a code.
  const lines = [];
  for (const input of ['hello', '🦊🦊']) {
    try {
      await emojiToAscii(input);
    } catch (error) {
      if (error instanceof EmojiAsciiError) lines.push(`${input} → ${error.code}`);
    }
}
document.querySelector('#errors').textContent = lines.join('\n');
}

main();
