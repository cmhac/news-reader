"""A topic model loaded from a bundle: encoders, one head per item kind, a story vector.

Heavy and distilled differ only in their bundles (research R4): heavy routes news through four
encoders and newsletters through two, distilled uses one encoder for both.
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import numpy as np
from numpy.typing import NDArray

from .decode import Decoded, Decoder
from .encoders import Encoder, EncoderSpec
from .tree import TopicTree

__all__ = ["Kind", "Labelled", "LoadedModel"]

Kind = Literal["news", "newsletter"]
Matrix = NDArray[np.float32]


@dataclass(frozen=True)
class Labelled:
    decoded: Decoded
    vector: Matrix


@dataclass
class _Head:
    encoders: list[str]
    weights: Matrix
    bias: Matrix
    decoder: Decoder


class LoadedModel:
    def __init__(
        self,
        name: str,
        version: str,
        encoders: dict[str, Encoder],
        heads: dict[str, _Head],
        story_encoder: str,
        story_cutoff: float,
    ) -> None:
        self.name = name
        self.version = version
        self.encoders = encoders
        self.heads = heads
        self.story_encoder = story_encoder
        self.story_cutoff = story_cutoff

    @property
    def full_version(self) -> str:
        return f"{self.name}-{self.version}"

    @classmethod
    def load(cls, bundle_dir: Path, hf_dir: Path, tree: TopicTree) -> LoadedModel:
        """`bundle_dir` holds manifest.json, joined weight files and heads.npz; `hf_dir/<base>`
        holds each public base model saved locally at build time."""
        manifest = json.loads((bundle_dir / "manifest.json").read_text(encoding="utf-8"))
        encoders: dict[str, Encoder] = {}
        for spec in manifest["encoders"]:
            weights = bundle_dir / spec["weights"] if spec.get("weights") else None
            encoders[spec["name"]] = Encoder(
                EncoderSpec(
                    spec["name"],
                    hf_dir / spec["base"],
                    spec["pooling"],
                    weights,
                    int(spec.get("max_length", 256)),
                )
            )
        arrays = np.load(bundle_dir / "heads.npz", allow_pickle=False)
        decode = manifest["decode"]
        heads: dict[str, _Head] = {}
        for kind, head in manifest["heads"].items():
            classes = [str(c) for c in arrays[f"{head['name']}_classes"]]
            heads[kind] = _Head(
                list(head["encoders"]),
                arrays[f"{head['name']}_W"].astype(np.float32),
                arrays[f"{head['name']}_b"].astype(np.float32),
                Decoder(tree, classes, float(decode["tau"]), float(decode["second_r"])),
            )
        return cls(
            str(manifest["model"]),
            str(manifest["version"]),
            encoders,
            heads,
            str(manifest["story"]["encoder"]),
            float(manifest["story"]["cutoff"]),
        )

    def label(self, texts: Sequence[str], kind: Kind) -> list[Labelled]:
        if not texts:
            return []
        head = self.heads[kind]
        needed = set(head.encoders) | {self.story_encoder}
        embedded = {name: self.encoders[name].encode(texts) for name in sorted(needed)}
        features = np.hstack([embedded[name] for name in head.encoders])
        logits = features @ head.weights + head.bias
        logits -= logits.max(axis=1, keepdims=True)
        probabilities = np.exp(logits)
        probabilities /= probabilities.sum(axis=1, keepdims=True)
        decoded = head.decoder.decode(probabilities.astype(np.float32))
        story = embedded[self.story_encoder]
        return [Labelled(d, story[i]) for i, d in enumerate(decoded)]
