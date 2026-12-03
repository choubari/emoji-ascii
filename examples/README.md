# Examples

Each folder is a small, complete project. Inside this repository they use the
local build of the library (`"emoji-ascii": "workspace:*"`), so they always
match the code next to them. In your own project, use the published package
instead: `npm i emoji-ascii`.

| Folder | Shows | Run |
| --- | --- | --- |
| [`react`](./react) | `EmojiAscii`, `EmojiAsciiAnimation`, `EmojiAsciiScene`, error fallbacks | `pnpm --filter example-react dev` |
| [`vanilla`](./vanilla) | No framework: `emojiToAscii`, `playAscii`, the `<emoji-ascii>` element, error codes | `pnpm --filter example-vanilla dev` |
| [`nextjs`](./nextjs) | Server Components that bake art at build time, client playback, a hero scene | `pnpm --filter example-nextjs dev` |
| [`node`](./node) | A script: art in the terminal, frames written to a file, error codes | `pnpm --filter example-node start` |
| [`html`](./html) | One `<script>` tag from a CDN, no build step (works once the package is on npm) | open `index.html` |

Build the library once first: `pnpm --filter emoji-ascii build`.

The [studio](https://ascii.choubari.com) writes code like this for any settings you pick.
