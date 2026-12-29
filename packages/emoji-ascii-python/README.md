# emoji-ascii for Python

Turn emoji into ASCII art and animations, from Python.

```bash
pip install emoji-ascii
```

It needs **Node.js 20 or newer**. Each call runs the
[emoji-ascii CLI](https://ascii.choubari.com/docs/cli) through `npx`, so the
art is exactly what the JavaScript library draws. The first call downloads the
CLI once.

```python
from emoji_ascii import emoji_to_ascii, emoji_to_animation

art = emoji_to_ascii("🦊", columns=48, color="original")
print(art)              # plain text
print(art.to_ansi())    # in color, for a terminal
html = art.to_html()    # colored spans, for a <pre>

rocket = emoji_to_animation("🚀", ["fly", "trail"], color="original")
rocket.play()           # in the terminal, until Ctrl-C
```

## Options

The [library's options](https://ascii.choubari.com/docs/options), in
snake_case: `columns`, `quality`, `mode`, `charset`, `ramp`, `color`
(`"none"`, `"original"` or `"#rrggbb"`), `invert`, `on_light`, `fill`,
`edges`, `rotate`, `detail`, `depth`, `sharpness`, `dither`, `normalize`,
`char_aspect`, `alpha_threshold`, `gamma`, `contrast`, `brightness`, `size`.
Animations also take `frames`, `fps`, `intensity` and `direction`, and an
[effect](https://ascii.choubari.com/docs/animation) or a list of them.

Leave an option out to get the library's default. `size` is the source
image's resolution, not how big the art shows.

## Results

`AsciiArt` has `text`, `columns`, `rows`, `cells` (rows of `Cell(char, color)`),
`to_html()` and `to_ansi()`.

`Animation` has `fps`, `frames`, `columns`, `rows` and `html` (true when the
frames are colored HTML), plus:

- `text_frames` and `ansi_frames`, every frame as plain text or terminal color;
- `play(loops=None, color=True)`, to play it in a terminal;
- `to_dict()`, the form `playAscii()` and `<AsciiPlayer>` take on a web page:

```python
import json

anim = emoji_to_animation("🇲🇦", "wave", color="original")
with open("flag.json", "w") as f:
    json.dump(anim.to_dict(), f)
```

## Errors

Everything raises `EmojiAsciiError`, with the CLI's own message: text that is
not a single emoji, an emoji without artwork yet, an invalid option, or
Node.js not found. A misspelled option name raises `TypeError`.

## Which CLI runs

By default, `npx` runs the CLI release line that matches this package
(`emoji-ascii-cli@0.4` for version 0.4.x). To use another build, set
`EMOJI_ASCII_CLI` to a full command, for example
`EMOJI_ASCII_CLI="node /path/to/emoji-ascii-cli/dist/cli.js"`.

Each call starts Node.js: about 0.8 s through `npx`. Installing the CLI
once brings that to about 0.3 s:

```bash
npm install -g emoji-ascii-cli
export EMOJI_ASCII_CLI=emoji-ascii
```

For many emoji at once, the [CLI](https://ascii.choubari.com/docs/cli) writes
them all in one run with `--out`.

## License

MIT. Emoji artwork: [Twemoji](https://github.com/jdecked/twemoji), CC-BY 4.0 —
credit it where the art appears.
