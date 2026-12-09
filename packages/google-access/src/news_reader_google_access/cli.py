"""Command line: `google-access check`."""

from __future__ import annotations

import asyncio
import sys
from collections.abc import Sequence

from .check import run_checks

__all__ = ["main"]


def main(argv: Sequence[str] | None = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    if args != ["check"]:
        print("usage: google-access check", file=sys.stderr)
        return 2
    results = asyncio.run(run_checks())
    for result in results:
        suffix = f": {result.detail}" if result.detail else ""
        print(f"{result.status:8} {result.name}{suffix}")
    return 1 if any(result.status == "missing" for result in results) else 0
