"""Turn emoji into ASCII art and animations.

    >>> from emoji_ascii import emoji_to_ascii
    >>> print(emoji_to_ascii("🦊", columns=40))

This package runs the emoji-ascii CLI, so it needs Node.js 20 or newer. The
art is exactly what the JavaScript library draws. Defaults are the library's:
an option you leave out is not sent.
"""

from __future__ import annotations

import json
from typing import Any, Dict, List, Optional, Sequence, Union

from ._art import Animation, AsciiArt, Cell
from ._run import CLI_VERSION, EmojiAsciiError, cli_command, run

__all__ = [
    "Animation",
    "AsciiArt",
    "CLI_VERSION",
    "Cell",
    "EmojiAsciiError",
    "cli_command",
    "emoji_to_animation",
    "emoji_to_ascii",
]
__version__ = "0.3.0"

# Python keyword -> CLI flag. Booleans are switches.
_OPTIONS = {
    "columns": "--columns",
    "quality": "--quality",
    "mode": "--mode",
    "charset": "--charset",
    "ramp": "--ramp",
    "color": "--color",
    "invert": "--invert",
    "on_light": "--on-light",
    "fill": "--fill",
    "edges": "--edges",
    "rotate": "--rotate",
    "detail": "--detail",
    "depth": "--depth",
    "sharpness": "--sharpness",
    "dither": "--dither",
    "normalize": "--no-normalize",
    "char_aspect": "--aspect",
    "alpha_threshold": "--alpha",
    "gamma": "--gamma",
    "contrast": "--contrast",
    "brightness": "--brightness",
    "size": "--size",
}
_ANIMATION = {"frames": "--frames", "fps": "--fps", "intensity": "--intensity", "direction": "--direction"}
_SWITCHES = {"invert", "on_light"}


def _flags(options: Dict[str, Any], known: Dict[str, str]) -> List[str]:
    unknown = sorted(set(options) - set(known))
    if unknown:
        raise TypeError(f"Unknown option {', '.join(unknown)}. Known options: {', '.join(sorted(known))}")
    args: List[str] = []
    for name, value in options.items():
        if value is None:
            continue
        if name in _SWITCHES:
            if value:
                args.append(known[name])
        elif name == "normalize":
            if value is False:
                args.append(known[name])
        else:
            if isinstance(value, bool):
                raise TypeError(f"{name} expects a value, not {value}")
            # `--flag=value`, so a value starting with "-" is not read as a flag.
            args.append(f"{known[name]}={value}")
    return args


def _emoji(emoji: str) -> str:
    if not isinstance(emoji, str) or not emoji.strip():
        raise EmojiAsciiError(f"Expected an emoji, got {emoji!r}")
    return emoji.strip()


def emoji_to_ascii(emoji: str, *, timeout: Optional[float] = 120, **options: Any) -> AsciiArt:
    """Draw one emoji as ASCII art.

    Options are the library's, in snake_case: ``columns``, ``quality``,
    ``mode``, ``charset``, ``ramp``, ``color`` (``"none"``, ``"original"`` or
    ``"#rrggbb"``), ``invert``, ``on_light``, ``fill``, ``edges``, ``rotate``,
    ``detail``, ``depth``, ``sharpness``, ``dither``, ``normalize``,
    ``char_aspect``, ``alpha_threshold``, ``gamma``, ``contrast``,
    ``brightness`` and ``size`` (the source resolution, not the display size).
    See https://ascii.choubari.com/docs/options.
    """
    # The emoji goes after `--`, so it is never read as a flag.
    args = ["--format=json"] + _flags(options, _OPTIONS) + ["--", _emoji(emoji)]
    return AsciiArt.from_json(json.loads(run(args, timeout)))


def emoji_to_animation(
    emoji: str,
    effect: Union[str, Sequence[str]] = "float",
    *,
    timeout: Optional[float] = 120,
    **options: Any,
) -> Animation:
    """Draw a looping animation of one emoji.

    ``effect`` is one effect or several, e.g. ``["fly", "trail"]``. Takes the
    same options as :func:`emoji_to_ascii`, plus ``frames``, ``fps``,
    ``intensity`` and ``direction``. See https://ascii.choubari.com/docs/animation.
    """
    effects = [effect] if isinstance(effect, str) else list(effect)
    if not effects or not all(isinstance(e, str) and e.strip() for e in effects):
        raise EmojiAsciiError(f"Expected one or more effects, got {effect!r}")
    args = ["--format=json", "--animate=" + ",".join(e.strip() for e in effects)]
    args += _flags(options, {**_OPTIONS, **_ANIMATION}) + ["--", _emoji(emoji)]
    return Animation.from_json(json.loads(run(args, timeout)))
