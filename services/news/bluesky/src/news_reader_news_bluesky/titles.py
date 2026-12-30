"""Link-preview titles that are no headline (spec 140): a web address, or the whole title of a
bot-check page. Longreads' own previews were sometimes built from such a page or from nothing."""

from __future__ import annotations

import re

__all__ = ["BOT_CHECK_TITLES", "unusable_title", "without_link_line"]

# Whole titles only, lower case, without trailing punctuation. A real headline that contains one
# of these is kept. Add phrases here.
BOT_CHECK_TITLES = (
    "client challenge",
    "just a moment",
    "attention required",
    "access denied",
    "pardon our interruption",
    "checking your browser",
    "verify you are human",
    "are you a robot",
)

_ADDRESS = re.compile(r"(?:https?://|(?:[\w-]+\.)+[a-z]{2,}/)\S*", re.IGNORECASE)
_ENDING = ".!?…:"


def unusable_title(title: str) -> bool:
    """True when the title is only a web address or exactly a known bot-check page title."""
    text = " ".join(title.split())
    if _ADDRESS.fullmatch(text):
        return True
    return text.casefold().rstrip(_ENDING).rstrip() in BOT_CHECK_TITLES


def without_link_line(title: str) -> str:
    """The title without last lines that are only a web address, unless nothing else is left.
    Politico puts its whole post here: the headline, an empty line and a short link (spec 144)."""
    lines = title.rstrip().splitlines()
    while lines and (not lines[-1].strip() or _ADDRESS.fullmatch(lines[-1].strip())):
        lines.pop()
    return "\n".join(lines) if any(line.strip() for line in lines) else title
