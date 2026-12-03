# Next.js (App Router)

```bash
pnpm install
pnpm --filter example-nextjs dev     # http://localhost:3000
```

- `next.config.mjs` keeps the native SVG renderer (`@resvg/resvg-js`) out of the bundle.
- `app/Fox.tsx` — a Server Component: the art is computed at build time and
  shipped as plain HTML, with no client JavaScript.
- `app/Rocket.tsx` — frames computed on the server, played on the client.
- `app/Hero.tsx` — a live scene (client only), like a homepage hero.

In your own app, install the published packages instead of the workspace link:

```bash
npm i emoji-ascii @resvg/resvg-js
```
