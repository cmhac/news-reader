"""Shared fakes for the topics worker tests: a small topic tree, a scripted labeller, an
in-memory store and a tiny local text encoder (no network, no real weights)."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx
import numpy as np
from news_reader_topics.decode import Decoded
from news_reader_topics.models import Kind, Labelled
from news_reader_topics.store import PostgrestTopicStore, WorkItem
from news_reader_topics.stories import GroupChange, NewsVector, SectionMatch
from news_reader_topics.tree import TopicTree, TreeNode
from news_reader_topics.trends import TrendWork
from news_reader_worker_core import WorkerSettings
from news_reader_worker_core.testing import FakeStorage

NOW = datetime(2026, 12, 22, 12, 0, tzinfo=UTC)
SECRET = "service-secret-value"
ENV = {
    "SUPABASE_URL": "https://db.test",
    "SUPABASE_SECRET_KEY": SECRET,
    "POLLER_CONTACT": "ops@reader.test",
}

POLITICS, ELECTION, VOTE, GOVERNMENT = "11000000", "20000065", "20000066", "20000067"
ECONOMY, MARKETS = "04000000", "20000344"
SPORT, FOOTBALL = "15000000", "20000822"


def tree() -> TopicTree:
    rows = [
        (POLITICS, None, 1),
        (ELECTION, POLITICS, 2),
        (VOTE, ELECTION, 3),
        (GOVERNMENT, POLITICS, 2),
        (ECONOMY, None, 1),
        (MARKETS, ECONOMY, 2),
        (SPORT, None, 1),
        (FOOTBALL, SPORT, 2),
    ]
    return TopicTree([TreeNode(c, p, lvl, f"iptc {c}", f"name {c}") for c, p, lvl in rows], "t1")


def unit(seed: str, dim: int = 4) -> np.ndarray[Any, np.dtype[np.float32]]:
    digest = hashlib.sha256(seed.encode()).digest()
    raw = np.frombuffer(digest[: dim * 4], dtype=np.uint32).astype(np.float32) + 1.0
    return (raw / np.linalg.norm(raw)).astype(np.float32)


def item(
    n: int,
    platform: str = "news",
    *,
    title: str | None = None,
    source: str | None = "s1",
    owner: str | None = None,
    hours: float = 0,
    failures: int = 0,
) -> WorkItem:
    return WorkItem(
        f"i{n}",
        platform,
        owner,
        source,
        NOW - timedelta(hours=hours),
        title or f"title {n}",
        f"about {n}" if platform == "news" else None,
        failures,
    )


class FakeLabeller:
    """Labels every text with `path`; a text containing `vec:<key>` gets `unit(key)` as its story
    vector, one containing `boom` makes the whole call fail."""

    def __init__(
        self,
        path: Sequence[str] = (POLITICS, ELECTION),
        second: Sequence[str] | None = None,
        name: str = "distilled",
        cutoff: float = 0.9,
        dim: int = 4,
    ) -> None:
        self.dim = dim
        self.name = name
        self.story_cutoff = cutoff
        self.path = list(path)
        self.second = list(second) if second else None
        self.calls: list[tuple[list[str], Kind]] = []

    @property
    def full_version(self) -> str:
        return f"{self.name}-v1"

    def label(self, texts: Sequence[str], kind: Kind) -> list[Labelled]:
        self.calls.append((list(texts), kind))
        if any("boom" in t for t in texts):
            raise RuntimeError("model fell over")
        out = []
        for text in texts:
            key = text.split("vec:", 1)[1].split()[0] if "vec:" in text else text
            out.append(Labelled(Decoded(list(self.path), self.second), unit(key, self.dim)))
        return out


class FakeTopicStore(FakeStorage):
    def __init__(
        self,
        queue: Sequence[WorkItem] = (),
        bodies: dict[str, str] | None = None,
        recent: Sequence[NewsVector] = (),
        first: dict[str, datetime] | None = None,
    ) -> None:
        super().__init__()
        self.queued = list(queue)
        self.body_rows = dict(bodies or {})
        self.recent = list(recent)
        self.first = dict(first or {})
        self.asked: list[tuple[str, str, datetime, int]] = []
        self.labels: list[dict[str, Any]] = []
        self.sections: dict[tuple[str, str], list[dict[str, Any]]] = {}
        self.vectors: list[dict[str, Any]] = []
        self.groups: list[GroupChange] = []
        self.matches: list[SectionMatch] = []
        self.pruned: list[datetime] = []
        self.recent_since: list[datetime] = []
        self.fixes: list[dict[str, Any]] = []
        self.fixes_since: list[datetime] = []
        self.trends: list[TrendWork] = []
        self.saved_trends: list[tuple[list[dict[str, Any]], datetime]] = []

    async def queue(self, model: str, version: str, since: datetime, limit: int) -> list[WorkItem]:
        self._maybe_fail("queue")
        self.asked.append((model, version, since, limit))
        return list(self.queued)

    async def bodies(self, ids: Sequence[str]) -> dict[str, str]:
        return {i: self.body_rows[i] for i in ids if i in self.body_rows}

    async def save_labels(self, rows: Sequence[dict[str, Any]]) -> None:
        self._maybe_fail("save_labels")
        self.labels.extend(rows)

    async def save_sections(self, item_id: str, model: str, rows: Sequence[dict[str, Any]]) -> None:
        self._maybe_fail("save_sections")
        self.sections[(item_id, model)] = list(rows)

    async def save_vectors(self, rows: Sequence[dict[str, Any]]) -> None:
        self.vectors.extend(rows)

    async def recent_news(
        self, model: str, since: datetime
    ) -> tuple[list[NewsVector], dict[str, datetime]]:
        self._maybe_fail("recent_news")
        self.recent_since.append(since)
        fresh = [
            NewsVector(
                r["item_id"],
                "s-" + r["item_id"],
                NOW,
                np.asarray(r["vector"], np.float32),
                self._group_of(r["item_id"]),
            )
            for r in self.vectors
            if r["section_index"] == -1
        ]
        return [n for n in [*self.recent, *fresh] if n.time >= since], dict(self.first)

    def _group_of(self, item_id: str) -> str | None:
        for n, change in enumerate(self.groups):
            if item_id in change.added:
                return f"g{n}"
        return None

    async def save_groups(self, model: str, version: str, changes: Sequence[GroupChange]) -> int:
        self.groups.extend(changes)
        return sum(len(c.added) for c in changes)

    async def save_section_matches(self, rows: Sequence[SectionMatch]) -> None:
        self.matches.extend(rows)

    async def prune_vectors(self, before: datetime) -> None:
        self.pruned.append(before)

    async def trend_work(self, model: str) -> list[TrendWork]:
        return list(self.trends)

    async def news_vectors(self, model: str, ids: Sequence[str]) -> dict[str, Any]:
        return {
            r["item_id"]: np.asarray(r["vector"], np.float32)
            for r in self.vectors
            if r["item_id"] in ids and r["section_index"] == -1
        }

    async def save_trends(self, rows: Sequence[dict[str, Any]], at: datetime) -> None:
        self._maybe_fail("save_trends")
        self.saved_trends.append((list(rows), at))

    async def corrections(self, since: datetime) -> list[dict[str, Any]]:
        self._maybe_fail("corrections")
        self.fixes_since.append(since)
        return list(self.fixes)


def recent_row(
    item_id: str, vector: Sequence[float] = (1, 0), group: str | None = None
) -> dict[str, Any]:
    return {
        "item_id": item_id,
        "source_id": f"s-{item_id}",
        "feed_time": NOW.isoformat(),
        "vector": list(vector),
        "group_id": group,
        "group_first_time": NOW.isoformat() if group else None,
    }


class LimitedRest:
    """`topic_recent_news` behind PostgREST: applies the request's filter, order and limit, and
    returns at most `max_rows` rows without saying that it cut the list (spec 143)."""

    def __init__(self, rows: Sequence[dict[str, Any]], max_rows: int = 1000) -> None:
        self.rows = list(rows)
        self.max_rows = max_rows
        self.requests: list[httpx.Request] = []
        self.fail_on: int | None = None  # which request fails
        self.arrives: dict[str, Any] | None = None  # stored after the first request

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if self.fail_on == len(self.requests):
            return httpx.Response(400, json={"message": "refused"})
        params = request.url.params
        rows = self.rows
        if params.get("order") == "item_id.asc":
            rows = sorted(rows, key=lambda r: str(r["item_id"]))
        if "item_id" in params:
            last = params["item_id"].removeprefix("gt.")
            rows = [r for r in rows if r["item_id"] > last]
        answer = rows[: min(self.max_rows, int(params.get("limit", self.max_rows)))]
        if self.arrives:
            self.rows.append(self.arrives)
            self.arrives = None
        return httpx.Response(200, json=answer)


class LimitedStore(FakeTopicStore):
    """The in-memory store, reading recent articles through the real client and a row limit."""

    def __init__(self, rest: LimitedRest, *args: Any) -> None:
        super().__init__(*args)
        self.real = PostgrestTopicStore(WorkerSettings.from_env(ENV), httpx.MockTransport(rest))

    async def recent_news(
        self, model: str, since: datetime
    ) -> tuple[list[NewsVector], dict[str, datetime]]:
        await super().recent_news(model, since)
        return await self.real.recent_news(model, since)


VOCAB = ["[PAD]", "[UNK]", "[CLS]", "[SEP]", "[MASK]", "the", "vote", "market", "game", "city"]


def tiny_encoder_dir(root: Path) -> Path:
    """A one-layer BERT with a ten-word vocabulary, saved like a Hugging Face model."""
    from transformers import BertConfig, BertModel, BertTokenizerFast  # type: ignore[attr-defined]

    root.mkdir(parents=True, exist_ok=True)
    vocab = root / "vocab.txt"
    vocab.write_text("\n".join(VOCAB) + "\n", encoding="utf-8")
    BertTokenizerFast(vocab_file=str(vocab)).save_pretrained(str(root))
    config = BertConfig(
        vocab_size=len(VOCAB),
        hidden_size=8,
        num_hidden_layers=1,
        num_attention_heads=2,
        intermediate_size=16,
        max_position_embeddings=32,
    )
    BertModel(config).save_pretrained(str(root))
    return root


def write_bundle(bundle: Path, hf: Path) -> None:
    """A two-encoder bundle over the tiny encoder, with heads for news and newsletters."""
    import torch
    from safetensors.torch import save_file
    from transformers import AutoModel

    tiny_encoder_dir(hf / "tiny")
    bundle.mkdir(parents=True, exist_ok=True)
    model = AutoModel.from_pretrained(str(hf / "tiny"))
    save_file(
        {k: v.to(torch.float16).contiguous() for k, v in model.state_dict().items()},
        str(bundle / "tuned.safetensors"),
    )
    classes = np.array([VOTE, GOVERNMENT, MARKETS, FOOTBALL])
    rng = np.random.default_rng(7)
    np.savez(
        bundle / "heads.npz",
        n_W=rng.normal(size=(16, 4)).astype(np.float32),
        n_b=np.zeros(4, np.float32),
        n_classes=classes,
        l_W=rng.normal(size=(8, 4)).astype(np.float32),
        l_b=np.zeros(4, np.float32),
        l_classes=classes,
    )
    manifest = {
        "model": "distilled",
        "version": "v1",
        "encoders": [
            {"name": "a", "base": "tiny", "pooling": "mean", "weights": "tuned.safetensors"},
            {"name": "b", "base": "tiny", "pooling": "cls", "max_length": 16},
        ],
        "heads": {
            "news": {"name": "n", "encoders": ["a", "b"]},
            "newsletter": {"name": "l", "encoders": ["a"]},
        },
        "decode": {"tau": 0.4, "second_r": 0.4},
        "story": {"encoder": "b", "cutoff": 0.9},
    }
    (bundle / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
