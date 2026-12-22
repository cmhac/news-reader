"""Text encoders: a Hugging Face model directory, optional fine-tuned weights, a pooling rule.

Weights are stored fp16 and computed in fp32 (research R3). Output rows are L2-normalised.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch
from numpy.typing import NDArray
from safetensors.torch import load_file
from transformers import AutoModel, AutoTokenizer

__all__ = ["Encoder", "EncoderSpec"]

BATCH = 16


@dataclass(frozen=True)
class EncoderSpec:
    name: str
    base_dir: Path
    pooling: str  # "cls" or "mean"
    weights: Path | None = None
    max_length: int = 256


class Encoder:
    def __init__(self, spec: EncoderSpec) -> None:
        if spec.pooling not in ("cls", "mean"):
            raise ValueError(f"unknown pooling {spec.pooling}")
        self.spec = spec
        self.tokenizer = AutoTokenizer.from_pretrained(str(spec.base_dir))
        model = AutoModel.from_pretrained(str(spec.base_dir), dtype=torch.float32)
        if spec.weights is not None:
            state = {k: v.float() for k, v in load_file(str(spec.weights)).items()}
            model.load_state_dict(state, strict=False)
        self.model = model.float().eval()
        self.dim = int(self.model.config.hidden_size)

    def encode(self, texts: Sequence[str]) -> NDArray[np.float32]:
        out = np.zeros((len(texts), self.dim), np.float32)
        order = np.argsort([len(t) for t in texts], kind="stable")
        with torch.inference_mode():
            for start in range(0, len(texts), BATCH):
                rows = order[start : start + BATCH]
                batch = self.tokenizer(
                    [texts[i] for i in rows],
                    truncation=True,
                    max_length=self.spec.max_length,
                    padding=True,
                    return_tensors="pt",
                )
                hidden = self.model(**batch).last_hidden_state
                if self.spec.pooling == "cls":
                    pooled = hidden[:, 0]
                else:
                    mask = batch["attention_mask"].unsqueeze(-1).float()
                    pooled = (hidden * mask).sum(1) / mask.sum(1).clamp_min(1e-9)
                pooled = torch.nn.functional.normalize(pooled, dim=-1)
                out[rows] = pooled.numpy()
        return out
