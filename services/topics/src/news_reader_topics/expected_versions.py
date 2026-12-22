"""The bundle versions and public base encoders this code accepts (spec 113, T006)."""

from __future__ import annotations

__all__ = ["BASE_ENCODERS", "BUNDLE_VERSIONS"]

BUNDLE_VERSIONS = {"heavy": "2026-12-22.1", "distilled": "2026-12-22.2"}

# name -> (Hugging Face repo, pinned revision); licences checked Dec 22 2026 (research R2).
BASE_ENCODERS = {
    "bge-large": ("BAAI/bge-large-en-v1.5", "d4aa6901d3a41ba39fb536a557fa166f842b0e09"),
    "mxbai": ("mixedbread-ai/mxbai-embed-large-v1", "b33106f585b9ce46904ad7443a3b52b7a63e231c"),
    "gte-small": ("thenlper/gte-small", "17e1f347d17fe144873b1201da91788898c639cd"),
}
