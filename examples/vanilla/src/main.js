import 'emoji-ascii/element';
import { EmojiAsciiError, emojiToAnimation, emojiToAscii, toHtml } from 'emoji-ascii';
import { fitAscii, playAscii } from 'emoji-ascii/browser';

async function main() {
  const still = await emojiToAscii('🦊', { columns: 48, color: 'original' });
  const pre = document.querySelector('#still');
  pre.innerHTML = toHtml(still);
  // Scales the text to the parent's width (and height, if it has one).
  fitAscii(pre, still);

  const anim = await emojiToAnimation('🪙', { columns: 48, effect: 'spin', color: 'original' });
  fitAscii(document.querySelector('#anim'), anim);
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
