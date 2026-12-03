import { writeFile } from 'node:fs/promises';
import { EmojiAsciiError, animationToText, emojiToAnimation, emojiToAscii, toAnsi } from 'emoji-ascii';

// A still, in 24-bit color, straight to the terminal.
console.log(toAnsi(await emojiToAscii('🦊', { columns: 48, color: 'original' })));

// Frames for a website: play them with playAscii() from 'emoji-ascii/browser'.
const rocket = await emojiToAnimation('🚀', { columns: 64, effect: ['fly', 'trail'] });
await writeFile('rocket.json', JSON.stringify(animationToText(rocket)));
console.log(`rocket.json: ${rocket.frames.length} frames at ${rocket.fps} fps`);

// Every failure is an EmojiAsciiError with a code.
for (const input of ['hello', '🫪']) {
  try {
    await emojiToAscii(input);
  } catch (error) {
    if (!(error instanceof EmojiAsciiError)) throw error;
    console.log(`${input}: ${error.code}${error.code === 'UNSUPPORTED_EMOJI' ? ` — request it: ${error.issueUrl}` : ''}`);
  }
}
