# Python

```bash
pip install emoji-ascii
```

The Python package runs the emoji-ascii CLI, so it needs **Node.js 20 or
newer**. The art is exactly what the JavaScript library draws. See
[the CLI](./07-cli.md) for using it directly.

```python
from emoji_ascii import emoji_to_ascii, emoji_to_animation

art = emoji_to_ascii("🦊", columns=48, color="original")
print(art)              # plain text
print(art.to_ansi())    # in color, for a terminal
html = art.to_html()    # colored spans, for a <pre>

rocket = emoji_to_animation("🚀", ["fly", "trail"], color="original")
rocket.play()           # in the terminal, until Ctrl-C
```

Every [option](./03-options.md) is a keyword argument in snake_case:
`on_light`, `char_aspect`, `alpha_threshold`. Animations take an
[effect](./04-animation.md) or a list of them, plus `frames`, `fps`,
`intensity` and `direction`. Leave an option out to get the library's default.

| Result | |
| --- | --- |
| `AsciiArt` | `text`, `columns`, `rows`, `cells` (rows of `Cell(char, color)`), `to_html()`, `to_ansi()`. |
| `Animation` | `fps`, `frames`, `columns`, `rows`, `html`, `text_frames`, `ansi_frames`, `play()`, and `to_dict()` for `playAscii()` on a web page. |

Errors raise `EmojiAsciiError` with the CLI's message. A misspelled option
raises `TypeError`.

**Speed.** Each call starts Node.js: about 0.8 s through `npx`, which the
package uses by default. Install the CLI once to bring it to about 0.3 s:

```bash
npm install -g emoji-ascii-cli
export EMOJI_ASCII_CLI=emoji-ascii
```

`EMOJI_ASCII_CLI` takes any command that runs the CLI.
