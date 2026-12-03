# For AI agents

Coding assistants can use emoji-ascii without guessing.

- **[`/llms.txt`](https://ascii.choubari.com/llms.txt)** — a compact, plain-text guide to the whole API,
  served by this site. Point your assistant at it.
- **[`AGENTS.md`](https://github.com/choubari/emoji-ascii/blob/main/AGENTS.md)**
  — how the repository is laid out, how to build and test, and the rules for
  contributing.

## Rules of thumb for generated code

1. Only emoji are supported. Validate user input with `isEmoji`; never pass
   image URLs, text or SVG.
2. Prefer the high-level functions: `emojiToAscii`, `emojiToAnimation`, the
   `<emoji-ascii>` element, or the React components.
3. Render output in a monospace font at `line-height: 2ch` with
   `white-space: pre`, or the art is distorted.
4. Handle `EmojiAsciiError` by `code`. For `UNSUPPORTED_EMOJI`, show the
   emoji itself and, if useful, `error.issueUrl`.
5. On the server (Next.js, scripts), install `@resvg/resvg-js` and mark it
   external.
6. Use the [studio](https://ascii.choubari.com) to find good options: it prints the exact code.
