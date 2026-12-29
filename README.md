<div align="center">

# emoji-ascii

**Turn any emoji into ASCII art — still or animated — in any framework, in Node, in Python, or in your terminal.**

[Studio](https://ascii.choubari.com) · [Docs](https://ascii.choubari.com/docs) · [npm](https://www.npmjs.com/package/emoji-ascii) · [PyPI](https://pypi.org/project/emoji-ascii/) · [Request an emoji](https://github.com/choubari/emoji-ascii/issues/new?template=emoji-request.yml)

</div>

<table>
  <tr>
    <td><img src="apps/web/public/gallery/rocket.svg" alt="🚀 flying with an exhaust trail, in ASCII" width="260"></td>
    <td><img src="apps/web/public/gallery/morocco.svg" alt="🇲🇦 waving, in ASCII" width="260"></td>
    <td><img src="apps/web/public/gallery/heart.svg" alt="❤️ beating, in ASCII" width="260"></td>
  </tr>
  <tr>
    <td align="center"><code>effect: ['fly', 'trail', 'stars']</code></td>
    <td align="center"><code>effect: 'wave'</code></td>
    <td align="center"><code>effect: ['pulse', 'sparkle']</code></td>
  </tr>
  <tr>
    <td><img src="apps/web/public/gallery/tree.svg" alt="🌳 at high resolution, in ASCII" width="260"></td>
    <td><img src="apps/web/public/gallery/coin.svg" alt="🪙 spinning, in ASCII" width="260"></td>
    <td><img src="apps/web/public/gallery/cat.svg" alt="🐱 in braille characters" width="260"></td>
  </tr>
  <tr>
    <td align="center"><code>columns: 80</code></td>
    <td align="center"><code>effect: 'spin'</code></td>
    <td align="center"><code>mode: 'braille'</code></td>
  </tr>
</table>

More in the [gallery](https://ascii.choubari.com/gallery) — every one is a single emoji and a few options.

- **Looks hand-drawn.** Glyphs are matched to the emoji's contours (`/ \ | _ ( )`), outlines are traced on color as well as brightness, and flat emoji get depth.
- **Animates.** Fifteen looping effects — `fly`, `trail`, `wave`, `spin`, `pulse`, `glitch`… — plus live hero *scenes* with starfields and cursor ripples.
- **Runs anywhere.** A web component for plain HTML, Vue, Svelte and friends; React components; server rendering in Next.js; a CLI; a [Python package](https://ascii.choubari.com/docs/python).
- **Zero dependencies.** Node rendering uses the optional `@resvg/resvg-js`.
- **Emoji only, on purpose.** Every emoji is drawn from the same pinned Twemoji artwork, so the result is identical everywhere. Photos, text and SVG files are out of scope.

## Try it

The **[studio](https://ascii.choubari.com)** lets you pick any emoji, tune every option live, and copy ready-to-paste code for HTML, React, Next.js, JavaScript or the CLI.

Or in a terminal, no install:

```bash
npx emoji-ascii-cli 🦊 --color original
npx emoji-ascii-cli 🇲🇦 --animate wave --color original
npx emoji-ascii-cli 🚀 --animate fly,trail,stars
```

## Install

```bash
npm i emoji-ascii
```

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/emoji-ascii@0/dist/element.js"></script>
<emoji-ascii emoji="🚀" effect="fly trail" color="original" style="width: 420px"></emoji-ascii>
```

```tsx
import { EmojiAsciiAnimation } from 'emoji-ascii/react';

<EmojiAsciiAnimation emoji="🪙" effect="spin" color="original" />
```

```ts
import { emojiToAscii } from 'emoji-ascii';

const art = await emojiToAscii('🦊', { columns: 48 });
console.log(art.text);
```

Everything else — every option, every effect, scenes, Next.js server rendering, the API reference — is in the **[docs](https://ascii.choubari.com/docs)** (also readable [on GitHub](./docs)).

## New emoji

Nothing here lists emoji by hand. Any valid emoji is accepted and its artwork fetched by codepoint, so new emoji start working as soon as Twemoji draws them. Until then they fail with a clear `UNSUPPORTED_EMOJI` error whose `issueUrl` opens a prefilled request — the studio shows the same button.

## Tested against every emoji

`node scripts/crash-test.mjs` runs the real pipeline on the full Unicode emoji set: every emoji is validated, every supported one rendered in all four modes at three sizes, and every flag animated with `wave`. Last run: **1,914 emoji, 1,905 drawn, 270 flags waved, 13,335 extra renders, 0 failures.**

## Repository

| Path | |
| --- | --- |
| [`packages/emoji-ascii`](./packages/emoji-ascii) | The library. |
| [`packages/emoji-ascii-cli`](./packages/emoji-ascii-cli) | The `emoji-ascii` command. |
| [`apps/web`](./apps/web) | The studio and docs site. |
| [`docs`](./docs) | Documentation, rendered by the site. |
| [`examples`](./examples) | Small, copyable integrations. |
| [`scripts`](./scripts) | Crash test, gallery rendering, glyph measurement, build-time baking. |

```bash
pnpm install
pnpm build        # library, CLI, then the studio
pnpm test         # unit tests
pnpm dev          # the studio at localhost:5173
pnpm crash-test   # every emoji, ~10 minutes
```

The studio is deployed by Cloudflare (Workers Builds): a preview for every pull request, production on merge to `main`.

Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md). Using an AI assistant? Point it at [AGENTS.md](./AGENTS.md) and [llms.txt](https://ascii.choubari.com/llms.txt).

## Author

Made by [Kawtar Choubari](https://choubari.com).

## License

Code: [MIT](./LICENSE). Emoji artwork: [Twemoji](https://github.com/jdecked/twemoji) by Twitter and contributors, [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) — credit it wherever the art appears.
