import { createRoot } from 'react-dom/client';
import { EmojiAscii, EmojiAsciiAnimation, EmojiAsciiScene } from 'emoji-ascii/react';
import './styles.css';

function App() {
  return (
    <main>
      <h1>emoji-ascii in React</h1>

      <section>
        <h2>A still</h2>
        <EmojiAscii emoji="🦊" color="original" style={{ width: 360, maxWidth: '100%' }} />
      </section>

      <section>
        <h2>An animation</h2>
        <EmojiAsciiAnimation emoji="🇲🇦" effect="wave" color="original" style={{ width: 360, maxWidth: '100%' }} />
      </section>

      <section>
        <h2>A live scene</h2>
        <EmojiAsciiScene
          emoji="🚀"
          effect={['fly', 'trail']}
          background={['stars', 'ripple']}
          color="original"
          style={{ height: 320, fontSize: 10 }}
        />
      </section>

      <section>
        <h2>Errors fall back gracefully</h2>
        {/* Not an emoji: the error fallback renders instead of the art. */}
        <EmojiAscii emoji="hello" errorFallback={<p className="note">“hello” is not an emoji.</p>} />
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
