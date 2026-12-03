# Next.js (App Router)

Copy these files into an app:

```bash
npm i emoji-ascii @resvg/resvg-js
```

- `next.config.mjs` keeps the native SVG renderer out of the bundle.
- `app/Fox.tsx` — a Server Component: the art is computed at build time and
  shipped as plain HTML, with no client JavaScript.
- `app/Rocket.tsx` — frames computed on the server, played on the client.
- `app/Hero.tsx` — a live scene (client only), like a homepage hero.
