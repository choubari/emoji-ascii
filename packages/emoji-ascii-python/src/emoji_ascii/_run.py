"""Find and run the emoji-ascii CLI. Every call is one Node.js process."""

from __future__ import annotations

import os
import shlex
import shutil
import subprocess
from typing import List, Optional

#: The CLI release line this package is written for. npx takes the newest 0.3.x.
CLI_VERSION = "0.4"


class EmojiAsciiError(Exception):
    """The emoji could not be drawn, an option was invalid, or Node.js is missing."""


def cli_command() -> List[str]:
    """The command that runs the CLI, without arguments.

    In order: the ``EMOJI_ASCII_CLI`` environment variable (a full command,
    e.g. ``node /path/to/cli.js``), then ``npx``, which downloads
    ``emoji-ascii-cli`` once and caches it.
    """
    override = os.environ.get("EMOJI_ASCII_CLI")
    if override:
        return shlex.split(override)
    npx = shutil.which("npx")
    if npx:
        return [npx, "--yes", f"emoji-ascii-cli@{CLI_VERSION}"]
    raise EmojiAsciiError(
        "emoji-ascii needs Node.js 20 or newer (it runs the emoji-ascii CLI). "
        "Install it from https://nodejs.org, or set EMOJI_ASCII_CLI to a command that runs the CLI."
    )


def run(args: List[str], timeout: Optional[float] = 120) -> str:
    """Run the CLI and return its standard output."""
    command = cli_command() + args
    try:
        done = subprocess.run(
            command,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            # Keep npx from stopping to ask before its first download.
            env={**os.environ, "npm_config_yes": "true"},
        )
    except FileNotFoundError as error:
        raise EmojiAsciiError(f"Could not run {command[0]!r}: {error}") from error
    except subprocess.TimeoutExpired as error:
        raise EmojiAsciiError(f"The emoji-ascii CLI did not finish within {timeout} seconds") from error
    if done.returncode != 0:
        raise EmojiAsciiError(_reason(done.stderr) or f"The emoji-ascii CLI exited with code {done.returncode}")
    return done.stdout


def _reason(stderr: str) -> str:
    """The CLI's own message, without npm's notices around it."""
    lines = [line.strip() for line in stderr.splitlines() if line.strip()]
    for line in reversed(lines):
        if line.startswith("emoji-ascii: "):
            return line[len("emoji-ascii: ") :]
    return "\n".join(lines)
