import Fox from './Fox';
import Hero from './Hero';
import Rocket from './Rocket';

export default function Page() {
  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '32px 20px' }}>
      <h1>emoji-ascii in Next.js</h1>

      <h2>Server Component: art baked at build time, no client JavaScript</h2>
      <Fox />

      <h2>Frames computed on the server, played on the client</h2>
      <Rocket />

      <h2>A live scene (client only)</h2>
      <Hero />
    </main>
  );
}
