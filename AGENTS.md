# AGENTS.md

Guidance for AI coding agents working **on** this repository. To *use* the
library in another project, read [llms.txt](https://ascii.choubari.com/llms.txt)
or the [docs](./docs) instead.

## What this is

A pnpm monorepo:

- `packages/emoji-ascii` — the published library (TypeScript, zero runtime deps).
- `packages/emoji-ascii-cli` — the `emoji-ascii` CLI (depends on `@resvg/resvg-js`).
- `packages/emoji-ascii-python` — the `emoji-ascii` Python package (PyPI). It runs the CLI; no art code of its own.
- `apps/web` — the studio + docs site (Vite, React). Docs are the Markdown in `/docs`.
- `examples/` — runnable React, plain JS, Next.js and Node projects, linked to the local library (`workspace:*`).
- `scripts/` — `crash-test.mjs` (every emoji), `build-gallery.mjs` (gallery SVGs), `build-og.mjs` (social card), `gen-glyphs.mjs` (glyph shapes), `bake.mjs`.

## Commands

```bash
pnpm install
pnpm build                               # required before tests: tests import dist/
pnpm test                                # node:test unit tests
pnpm --filter emoji-ascii test:browser   # art fits its box under a minimum font size (needs Chrome)
pnpm typecheck
(cd packages/emoji-ascii-python && EMOJI_ASCII_CLI="node ../emoji-ascii-cli/dist/cli.js" PYTHONPATH=src python3 -m unittest discover -s tests)   # Python package
node scripts/crash-test.mjs --only flags # quick end-to-end check (~2 min, needs network)
pnpm dev                                 # studio
pnpm --filter example-react dev          # any example: react, vanilla, nextjs, node
NODE_ENV=production pnpm --filter example-nextjs build   # Next refuses to build with NODE_ENV=development
```

## Rules

- Commit messages and PR titles follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`...). They feed the changelog. Releases are manual (the Release workflow, started by the maintainer); never bump versions, edit `CHANGELOG.md` or publish yourself.

- The library converts **emoji only**. Do not add support for images, text or SVG input.
- No runtime dependencies in `packages/emoji-ascii`. Node-only code goes behind the `node` export condition (`src/node.ts`); browser files must only use relative imports so they work from a CDN.
- Every option has one default, in `resolveOptions` (`src/ascii.ts`). The studio and docs read from it; never restate a default elsewhere without checking.
- Effects must loop seamlessly over `t ∈ [0, 1)` and be deterministic per `seed`.
- `src/glyphs.ts` is generated — regenerate with `node scripts/gen-glyphs.mjs`, never hand-edit.
- A change to options or effects updates, in the same change: `src/types.ts` JSDoc, `/docs`, the studio controls (`apps/web/src/studio`), the CLI flags, the Python keywords (`packages/emoji-ascii-python`), and tests.
- Rendering changes: show before/after ASCII and run the crash test.
- Keep docs readable on GitHub: link to the site as `https://ascii.choubari.com/...`; the site rewrites those to in-app links.
