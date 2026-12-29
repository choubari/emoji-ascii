"""Argument building and CLI discovery. No Node.js needed."""

import os
import shutil
import unittest
from unittest import mock

import emoji_ascii
from emoji_ascii import EmojiAsciiError, cli_command
from emoji_ascii import _run
from emoji_ascii.__init__ import _ANIMATION, _OPTIONS, _flags


class Flags(unittest.TestCase):
    def test_values_use_equals_so_dashes_are_safe(self):
        self.assertEqual(_flags({"columns": 40, "charset": "-+"}, _OPTIONS), ["--columns=40", "--charset=-+"])

    def test_switches(self):
        self.assertEqual(_flags({"invert": True, "on_light": True}, _OPTIONS), ["--invert", "--on-light"])
        self.assertEqual(_flags({"invert": False, "on_light": None}, _OPTIONS), [])

    def test_normalize_is_on_unless_false(self):
        self.assertEqual(_flags({"normalize": True}, _OPTIONS), [])
        self.assertEqual(_flags({"normalize": False}, _OPTIONS), ["--no-normalize"])

    def test_renamed_options(self):
        self.assertEqual(
            _flags({"char_aspect": 0.6, "alpha_threshold": 0.1}, _OPTIONS), ["--aspect=0.6", "--alpha=0.1"]
        )

    def test_none_is_left_out(self):
        self.assertEqual(_flags({"columns": None, "color": None}, _OPTIONS), [])

    def test_unknown_option(self):
        with self.assertRaisesRegex(TypeError, "Unknown option colour"):
            _flags({"colour": "original"}, _OPTIONS)

    def test_animation_options_only_for_animations(self):
        with self.assertRaises(TypeError):
            emoji_ascii.emoji_to_ascii("🦊", fps=30)
        self.assertEqual(_flags({"fps": 30}, {**_OPTIONS, **_ANIMATION}), ["--fps=30"])

    def test_booleans_are_not_values(self):
        with self.assertRaises(TypeError):
            _flags({"columns": True}, _OPTIONS)

    def test_every_cli_flag_is_known(self):
        # The CLI's own option list, so a new flag is not silently missing here.
        cli = os.path.join(os.path.dirname(__file__), "..", "..", "emoji-ascii-cli", "src", "cli.ts")
        if not os.path.exists(cli):
            self.skipTest("not in the monorepo")
        with open(cli, encoding="utf-8") as f:
            source = f.read()
        flags = set(_OPTIONS.values()) | set(_ANIMATION.values()) | {"--animate", "--format", "--out", "--help", "--version"}
        import re

        declared = {"--" + m for m in re.findall(r"^\s+'?([a-z-]+)'?: \{ type:", source, re.M)}
        self.assertEqual(sorted(declared - flags), [], "CLI flags with no Python option")


class Discovery(unittest.TestCase):
    def test_env_override(self):
        with mock.patch.dict(os.environ, {"EMOJI_ASCII_CLI": "node '/path with space/cli.js'"}):
            self.assertEqual(cli_command(), ["node", "/path with space/cli.js"])

    def test_npx_pins_the_release_line(self):
        env = {k: v for k, v in os.environ.items() if k != "EMOJI_ASCII_CLI"}
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.object(shutil, "which", return_value="/bin/npx"):
            self.assertEqual(cli_command(), ["/bin/npx", "--yes", f"emoji-ascii-cli@{_run.CLI_VERSION}"])

    def test_no_node(self):
        env = {k: v for k, v in os.environ.items() if k != "EMOJI_ASCII_CLI"}
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.object(shutil, "which", return_value=None):
            with self.assertRaisesRegex(EmojiAsciiError, "Node.js 20"):
                emoji_ascii.emoji_to_ascii("🦊")

    def test_reason_skips_npm_noise(self):
        stderr = "npm warn exec The following package was not found\nemoji-ascii: Unknown effect \"zoom\"\n"
        self.assertEqual(_run._reason(stderr), 'Unknown effect "zoom"')

    def test_bad_input_before_running(self):
        for bad in ["", "   ", None, 5]:
            with self.assertRaises(EmojiAsciiError):
                emoji_ascii.emoji_to_ascii(bad)
        with self.assertRaises(EmojiAsciiError):
            emoji_ascii.emoji_to_animation("🦊", effect=[])


class Versions(unittest.TestCase):
    def test_versions_agree(self):
        root = os.path.join(os.path.dirname(__file__), "..")
        with open(os.path.join(root, "pyproject.toml"), encoding="utf-8") as f:
            pyproject = f.read()
        self.assertIn(f'version = "{emoji_ascii.__version__}"', pyproject)
        self.assertTrue(emoji_ascii.__version__.startswith(_run.CLI_VERSION + "."))


if __name__ == "__main__":
    unittest.main()
