"""The results: still art and animations, with the same renderers as the JS library."""

from __future__ import annotations

import html as _html
import re
import sys
import time
from dataclasses import dataclass
from typing import Any, Dict, List, NamedTuple, Optional, TextIO

ESC = "\x1b"
RESET = f"{ESC}[0m"


class Cell(NamedTuple):
    char: str
    #: ``#rrggbb``, or ``None`` when the art has no color.
    color: Optional[str] = None


def _escape(text: str) -> str:
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _channels(hex_color: str) -> str:
    """``#rgb`` or ``#rrggbb`` as ``r;g;b`` for a terminal escape."""
    digits = hex_color[1:]
    if len(digits) == 3:
        digits = "".join(d * 2 for d in digits)
    n = int(digits, 16)
    return f"{(n >> 16) & 255};{(n >> 8) & 255};{n & 255}"


@dataclass(frozen=True)
class AsciiArt:
    """One picture. ``str(art)`` is the plain text."""

    columns: int
    rows: int
    #: ``rows`` lines of ``columns`` cells.
    cells: List[List[Cell]]
    #: Plain text, newline separated, trailing blanks trimmed.
    text: str
    #: The character empty cells are written as (U+2800 in braille mode).
    blank: str = " "

    @classmethod
    def from_json(cls, data: Dict[str, Any]) -> "AsciiArt":
        cells = [[Cell(c["char"], c.get("color")) for c in row] for row in data["cells"]]
        return cls(data["columns"], data["rows"], cells, data["text"], data.get("blank") or " ")

    def __str__(self) -> str:
        return self.text

    def to_html(self) -> str:
        """Runs of one color become one ``<span>``. Put it in a ``<pre>``."""
        lines = []
        for row in self.cells:
            out, run, color = "", "", None
            for cell in row:
                if cell.color != color:
                    out += _span(run, color)
                    run, color = "", cell.color
                run += self.blank if cell.char == " " else cell.char
            lines.append(out + _span(run, color))
        return "\n".join(lines)

    def to_ansi(self) -> str:
        """24-bit color escapes for a terminal."""
        lines = []
        for row in self.cells:
            out, current = "", None
            for cell in row:
                if cell.color != current:
                    if current:
                        out += RESET
                    current = cell.color
                    if current:
                        out += f"{ESC}[38;2;{_channels(current)}m"
                out += cell.char
            lines.append(out + RESET if current else out)
        return "\n".join(lines)


def _span(run: str, color: Optional[str]) -> str:
    if not run:
        return ""
    return f'<span style="color:{color}">{_escape(run)}</span>' if color else _escape(run)


_SPAN = re.compile(r'<span style="color:(#[0-9a-fA-F]{3,6})">(.*?)</span>', re.S)


@dataclass(frozen=True)
class Animation:
    """A loop of frames. ``frames`` are HTML when ``html`` is true (``color="original"``)."""

    fps: float
    frames: List[str]
    columns: int
    rows: int
    html: bool = False

    @classmethod
    def from_json(cls, data: Dict[str, Any]) -> "Animation":
        return cls(data["fps"], list(data["frames"]), data.get("columns", 0), data.get("rows", 0), bool(data.get("html")))

    @property
    def text_frames(self) -> List[str]:
        """Every frame as plain text."""
        if not self.html:
            return self.frames
        # Like the library's `text`: trailing blanks (spaces, or braille's U+2800) trimmed.
        return [
            "\n".join(line.rstrip(" \u2800") for line in _html.unescape(re.sub(r"<[^>]+>", "", f)).split("\n"))
            for f in self.frames
        ]

    @property
    def ansi_frames(self) -> List[str]:
        """Every frame with terminal color escapes (plain text if uncolored)."""
        if not self.html:
            return self.frames
        return [
            _html.unescape(_SPAN.sub(lambda m: f"{ESC}[38;2;{_channels(m.group(1))}m{m.group(2)}{RESET}", f))
            for f in self.frames
        ]

    def to_dict(self) -> Dict[str, Any]:
        """The compact form ``playAscii`` and ``<AsciiPlayer>`` take on a web page."""
        out: Dict[str, Any] = {"fps": self.fps, "frames": self.frames, "columns": self.columns, "rows": self.rows}
        if self.html:
            out["html"] = True
        return out

    def play(self, loops: Optional[int] = None, color: bool = True, file: Optional[TextIO] = None) -> None:
        """Play in a terminal, redrawing in place. Runs until Ctrl-C unless ``loops`` is set."""
        out = file or sys.stdout
        frames = self.ansi_frames if color else self.text_frames
        height = max(self.rows, *(f.count("\n") + 1 for f in frames))
        out.write(f"{ESC}[?25l" + "\n" * height)
        try:
            shown = 0
            while loops is None or shown < loops * len(frames):
                frame = frames[shown % len(frames)].split("\n")
                lines = frame + [""] * (height - len(frame))
                out.write(f"{ESC}[{height}A\r" + "\n".join(f"{ESC}[2K{line}" for line in lines) + "\n")
                out.flush()
                shown += 1
                time.sleep(1 / self.fps)
        except KeyboardInterrupt:
            pass
        finally:
            out.write(f"{ESC}[?25h")
            out.flush()
