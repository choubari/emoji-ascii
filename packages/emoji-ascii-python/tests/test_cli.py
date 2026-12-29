"""End to end: runs the real CLI. Needs Node.js and network (Twemoji artwork).

Set EMOJI_ASCII_CLI to test a local build, e.g.
    EMOJI_ASCII_CLI="node ../emoji-ascii-cli/dist/cli.js" python -m unittest
"""

import io
import json
import re
import shutil
import unittest

from emoji_ascii import AsciiArt, EmojiAsciiError, emoji_to_animation, emoji_to_ascii
from emoji_ascii._run import cli_command, run

try:
    cli_command()
    HAVE_CLI = shutil.which("node") is not None
except EmojiAsciiError:
    HAVE_CLI = False

ESCAPES = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")


def cli(*args):
    """The CLI's own output, minus the one newline it adds."""
    out = run(list(args))
    return out[:-1] if out.endswith("\n") else out


@unittest.skipUnless(HAVE_CLI, "needs Node.js")
class Still(unittest.TestCase):
    CASES = [
        ("🦊", ["--columns=32", "--color=original"]),
        ("❤️", ["--columns=24"]),
        ("🐶", ["--columns=30", "--mode=braille", "--color=original"]),  # blank is U+2800
        ("🇲🇦", ["--columns=28", "--color=#4d7cff"]),
        ("👩‍💻", ["--columns=26", "--mode=quadrants", "--color=original", "--on-light"]),
        ("🎉", ["--columns=20", "--charset=<&>"]),  # characters HTML must escape
    ]

    def test_renderers_match_the_cli(self):
        for emoji, flags in self.CASES:
            with self.subTest(emoji=emoji, flags=flags):
                art = AsciiArt.from_json(json.loads(cli("--format=json", *flags, "--", emoji)))
                self.assertEqual(art.to_html(), cli("--format=html", *flags, "--", emoji))
                self.assertEqual(art.to_ansi(), cli("--format=ansi", *flags, "--", emoji))
                self.assertEqual(art.text, cli("--format=text", *flags, "--", emoji))
                self.assertEqual(len(art.cells), art.rows)
                self.assertTrue(all(len(row) == art.columns for row in art.cells))

    def test_options_reach_the_cli(self):
        art = emoji_to_ascii("🦊", columns=20, color="original", invert=True, normalize=False, char_aspect=0.6)
        same = AsciiArt.from_json(
            json.loads(cli("--format=json", "--columns=20", "--color=original", "--invert", "--no-normalize", "--aspect=0.6", "--", "🦊"))
        )
        self.assertEqual(art, same)
        self.assertEqual(art.columns, 20)
        self.assertTrue(art.cells[art.rows // 2][art.columns // 2].color.startswith("#"))
        self.assertEqual(str(art), art.text)

    def test_quality_and_columns(self):
        self.assertEqual(emoji_to_ascii("🦊", quality="compact").columns, 40)
        self.assertEqual(emoji_to_ascii("🦊", quality="compact", columns=30).columns, 30)

    def test_no_color_means_no_colors(self):
        art = emoji_to_ascii("🦊", columns=16)
        self.assertTrue(all(cell.color is None for row in art.cells for cell in row))
        self.assertEqual(art.to_ansi(), "\n".join("".join(c.char for c in row) for row in art.cells))


@unittest.skipUnless(HAVE_CLI, "needs Node.js")
class Animations(unittest.TestCase):
    def test_frames_and_forms(self):
        colored = emoji_to_animation("🚀", ["fly", "trail"], columns=24, frames=6, fps=12, color="original")
        plain = emoji_to_animation("🚀", ["fly", "trail"], columns=24, frames=6, fps=12)
        self.assertEqual((colored.fps, len(colored.frames), colored.columns), (12, 6, 24))
        self.assertTrue(colored.html and not plain.html)
        self.assertIn("<span", colored.frames[0])
        # Same characters, with or without color.
        self.assertEqual(colored.text_frames, plain.frames)
        trim = lambda f: "\n".join(line.rstrip(" ") for line in f.split("\n"))
        self.assertEqual([trim(ESCAPES.sub("", f)) for f in colored.ansi_frames], plain.frames)
        self.assertIn("\x1b[38;2;", colored.ansi_frames[0])
        self.assertEqual(colored.to_dict()["html"], True)
        self.assertNotIn("html", plain.to_dict())
        self.assertEqual(json.loads(json.dumps(plain.to_dict()))["frames"], plain.frames)

    def test_braille_frames(self):
        colored = emoji_to_animation("🐶", "float", columns=24, frames=3, mode="braille", color="original")
        plain = emoji_to_animation("🐶", "float", columns=24, frames=3, mode="braille")
        self.assertEqual(colored.text_frames, plain.frames)

    def test_default_effect_and_single_string(self):
        self.assertEqual(len(emoji_to_animation("🦊", columns=16, frames=3).frames), 3)
        self.assertEqual(len(emoji_to_animation("🇲🇦", "wave", columns=16, frames=3).frames), 3)

    def test_play(self):
        anim = emoji_to_animation("🦊", "bounce", columns=12, frames=3, fps=200, color="original")
        out = io.StringIO()
        anim.play(loops=2, file=out)
        written = out.getvalue()
        self.assertTrue(written.startswith("\x1b[?25l") and written.endswith("\x1b[?25h"))
        for frame in anim.text_frames:
            self.assertIn(frame.split("\n")[anim.rows // 2], ESCAPES.sub("", written))
        plain = io.StringIO()
        anim.play(loops=1, color=False, file=plain)
        self.assertNotIn("\x1b[38;2;", plain.getvalue())


@unittest.skipUnless(HAVE_CLI, "needs Node.js")
class Errors(unittest.TestCase):
    def test_messages_come_from_the_cli(self):
        for call, message in [
            (lambda: emoji_to_ascii("hello"), "not a single emoji"),
            (lambda: emoji_to_ascii("-c"), "not a single emoji"),
            (lambda: emoji_to_ascii("🦊🦊"), "not a single emoji"),
            (lambda: emoji_to_ascii("🦊", color="blue"), "--color expects"),
            (lambda: emoji_to_ascii("🦊", columns="wide"), "--columns expects a number"),
            (lambda: emoji_to_animation("🦊", "zoom"), 'Unknown effect "zoom"'),
        ]:
            with self.subTest(message=message):
                with self.assertRaisesRegex(EmojiAsciiError, re.escape(message)):
                    call()


if __name__ == "__main__":
    unittest.main()
