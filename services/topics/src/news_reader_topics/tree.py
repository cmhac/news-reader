"""The topic tree: IPTC Media Topics plus the project's changes (research R11)."""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path

__all__ = ["TopicTree", "TreeNode", "default_tree_path"]


@dataclass(frozen=True)
class TreeNode:
    code: str
    parent: str | None
    level: int
    iptc_name: str
    reader_name: str


def default_tree_path() -> Path:
    """`TOPIC_TREE_PATH`, else `packages/contracts/data/topic-tree.json` in this checkout."""
    configured = os.environ.get("TOPIC_TREE_PATH")
    if configured:
        return Path(configured)
    here = Path(__file__).resolve()
    for parent in here.parents:
        candidate = parent / "packages" / "contracts" / "data" / "topic-tree.json"
        if candidate.exists():
            return candidate
    raise FileNotFoundError("topic-tree.json not found; set TOPIC_TREE_PATH")


class TopicTree:
    """Codes are bare IPTC numbers (`20000011`) or project codes (`x:things_to_do`)."""

    def __init__(self, topics: list[TreeNode], version: str) -> None:
        self.version = version
        self.topics = {t.code: t for t in topics}
        for topic in topics:
            if topic.parent is not None and topic.parent not in self.topics:
                raise ValueError(f"topic {topic.code} has unknown parent {topic.parent}")

    @classmethod
    def load(cls, path: Path | None = None) -> TopicTree:
        data = json.loads((path or default_tree_path()).read_text(encoding="utf-8"))
        topics = [
            TreeNode(r["code"], r["parent"], int(r["level"]), r["iptc_name"], r["reader_name"])
            for r in data["topics"]
        ]
        return cls(topics, str(data["tree_version"]))

    def __contains__(self, code: object) -> bool:
        return code in self.topics

    def path(self, code: str) -> list[str]:
        """Top-level code first, `code` last."""
        out: list[str] = []
        current: str | None = code
        while current is not None:
            out.append(current)
            current = self.topics[current].parent
        return out[::-1]

    def name(self, code: str) -> str:
        return self.topics[code].reader_name
