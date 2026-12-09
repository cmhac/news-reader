"""Error fingerprint: service, exception type and the top frame of our own code (research D4)."""

from __future__ import annotations

import hashlib
import traceback
from dataclasses import dataclass
from pathlib import Path

from news_reader_contracts.generated.service_schema import Service

__all__ = ["Fingerprint", "fingerprint"]

_REPO_ROOT = Path(__file__).resolve().parents[4]


@dataclass(frozen=True)
class Fingerprint:
    digest: str
    error_type: str
    top_frame: str


def _top_frame(error: BaseException, root: Path) -> str:
    frames = traceback.extract_tb(error.__traceback__)
    if not frames:
        return "unknown"

    def inside(path: str) -> bool:
        candidate = Path(path).resolve()
        return candidate.is_relative_to(root) and "site-packages" not in candidate.parts

    own = [frame for frame in frames if inside(frame.filename)]
    frame = own[-1] if own else frames[-1]
    path = Path(frame.filename).resolve()
    shown = path.relative_to(root).as_posix() if path.is_relative_to(root) else path.name
    return f"{shown}:{frame.name}"[:500]


def fingerprint(
    service: Service, error: BaseException, repo_root: Path | None = None
) -> Fingerprint:
    root = (repo_root or _REPO_ROOT).resolve()
    kind = type(error)
    error_type = f"{kind.__module__}.{kind.__qualname__}"[:300]
    top = _top_frame(error, root)
    digest = hashlib.sha256(f"{service.value}|{error_type}|{top}".encode()).hexdigest()
    return Fingerprint(digest, error_type, top)
