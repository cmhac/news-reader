"""Build the private model bundles from the Dec 2026 topic spike's scratch folder (spec 113, T004).

Run by hand, never in CI (needs the spike folder, scikit-learn and the spike's weights):

    uv run python services/topics/scripts/build_bundle.py <spike dir> <out dir> <version>

Writes <out>/heavy/<version>/ and <out>/distilled/<version>/ in the layout of
specs/113-topic-labels/contracts/model-bundle.md. The output goes to the private `topic-models`
bucket, never the repo.

The distilled encoder comes from the spike's mail-free retrain (p10/nomailB.pt, Dec 22): public
headlines, public news (MN-DS) and synthetic passages only. Google's Workspace API user data
policy bars training shared models on readers' mail, so no reader mail went into it.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import torch
from safetensors.torch import save_file

PART = 45 * 1024 * 1024
BASES = {
    "bge-large": ("BAAI/bge-large-en-v1.5", "d4aa6901d3a41ba39fb536a557fa166f842b0e09"),
    "mxbai": ("mixedbread-ai/mxbai-embed-large-v1", "b33106f585b9ce46904ad7443a3b52b7a63e231c"),
    "gte-small": ("thenlper/gte-small", "17e1f347d17fe144873b1201da91788898c639cd"),
}


def code(q: str) -> str:
    return q.split(":", 1)[1] if q.startswith("medtop:") else q


def save_weights(state: dict[str, torch.Tensor], out: Path, name: str) -> dict[str, object]:
    path = out / name
    save_file({k: v.detach().to(torch.float16).contiguous() for k, v in state.items()}, str(path))
    data = path.read_bytes()
    parts = []
    for i in range(0, len(data), PART):
        part = f"{name}.part-{i // PART:03d}"
        (out / part).write_bytes(data[i : i + PART])
        parts.append(part)
    path.unlink()
    return {"name": name, "parts": parts, "sha256": hashlib.sha256(data).hexdigest()}


def plain_file(out: Path, name: str) -> dict[str, object]:
    data = (out / name).read_bytes()
    return {"name": name, "parts": [name], "sha256": hashlib.sha256(data).hexdigest()}


def main(spike: Path, out_root: Path, version: str) -> None:
    sys.path.insert(0, str(spike / "p7"))
    from common import SYNQ, YTR, L  # type: ignore[import-not-found]
    from sklearn.linear_model import LogisticRegression

    classes = sorted(set(YTR) | set(SYNQ))
    codes = np.array([code(c) for c in classes])

    # Heavy ------------------------------------------------------------------------------
    out = out_root / "heavy" / version
    out.mkdir(parents=True, exist_ok=True)
    z = np.load(spike / "p7/probs/bgelarge+ftnews+mxbai+ftnode_8_2_0_200.npz")
    # Newsletter head: the spike's flat LR on bge-large + ftnews (p5/flat.py, SW 2, C 8).
    import json as _json

    news = _json.loads((spike / "data/news_texts.json").read_text())
    nid = {x["id"]: i for i, x in enumerate(news)}
    tr = _json.loads((spike / "p3b/train_paths_all.json").read_text())
    test = _json.loads((spike / "p1/haiku_suggest.json").read_text())
    encs = ["bgelarge", "ftnews"]
    En, Es, Ex = L(encs, "news"), L(encs, "syn"), L(encs, "synx")
    X, Y, W = [], [], []
    for k, v in tr.items():
        if k in test:
            continue
        X.append(En[nid[k]])
        Y.append(v["path"][-1])
        W.append(1.0)
    synq = _json.loads((spike / "p5/syn_q.json").read_text())
    for i, q in enumerate(synq):
        X.append(Es[i])
        Y.append(q)
        W.append(2.0)
    j = 0
    for x in _json.loads((spike / "p5/syn/out_x.json").read_text()):
        for _ in x["texts"]:
            X.append(Ex[j])
            Y.append(x["q"])
            W.append(2.0)
            j += 1
    lr = LogisticRegression(C=8, max_iter=2000, class_weight="balanced")
    lr.fit(np.array(X), np.array(Y), sample_weight=np.array(W))
    np.savez(
        out / "heads.npz",
        news_W=z["W"].astype(np.float32),
        news_b=z["b"].astype(np.float32),
        news_classes=codes,
        letters_W=lr.coef_.T.astype(np.float32),
        letters_b=lr.intercept_.astype(np.float32),
        letters_classes=np.array([code(c) for c in lr.classes_]),
    )
    ftnews = torch.load("/home/user/ft_gtesmall_news.pt", map_location="cpu")
    ftnews = {k[4:]: v for k, v in ftnews.items() if k.startswith("enc.")}
    ftnode = torch.load(spike / "p7/ftnode.pt", map_location="cpu")
    assert [code(c) for c in ftnode["cls"]] == list(codes)
    files = [
        save_weights(ftnews, out, "ftnews.safetensors"),
        save_weights(ftnode["enc"], out, "ftnode.safetensors"),
        plain_file(out, "heads.npz"),
    ]
    manifest = {
        "model": "heavy",
        "version": version,
        "tree_version": "iptc-2026-09-30+nr.1",
        "base_encoders": [
            {"name": n, "repo": BASES[n][0], "revision": BASES[n][1]}
            for n in ("bge-large", "mxbai", "gte-small")
        ],
        "encoders": [
            {"name": "bgelarge", "base": "bge-large", "pooling": "cls"},
            {
                "name": "ftnews",
                "base": "gte-small",
                "pooling": "mean",
                "weights": "ftnews.safetensors",
            },
            {"name": "mxbai", "base": "mxbai", "pooling": "cls"},
            {
                "name": "ftnode",
                "base": "gte-small",
                "pooling": "mean",
                "weights": "ftnode.safetensors",
            },
        ],
        "heads": {
            "news": {"name": "news", "encoders": ["bgelarge", "ftnews", "mxbai", "ftnode"]},
            "newsletter": {"name": "letters", "encoders": ["bgelarge", "ftnews"]},
        },
        "decode": {"tau": 0.4, "second_r": 0.4},
        "story": {"encoder": "bgelarge", "cutoff": 0.80},
        "files": files,
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1))

    # Distilled --------------------------------------------------------------------------
    out = out_root / "distilled" / version
    out.mkdir(parents=True, exist_ok=True)
    dist = torch.load(spike / "p10/nomailB.pt", map_location="cpu")
    assert [code(c) for c in dist["cls"]] == list(codes)
    np.savez(
        out / "heads.npz",
        all_W=dist["head"]["weight"].numpy().T.astype(np.float32),
        all_b=dist["head"]["bias"].numpy().astype(np.float32),
        all_classes=codes,
    )
    files = [save_weights(dist["enc"], out, "nomail.safetensors"), plain_file(out, "heads.npz")]
    manifest = {
        "model": "distilled",
        "version": version,
        "tree_version": "iptc-2026-09-30+nr.1",
        "base_encoders": [
            {"name": "gte-small", "repo": BASES["gte-small"][0], "revision": BASES["gte-small"][1]}
        ],
        "encoders": [
            {
                "name": "nomail",
                "base": "gte-small",
                "pooling": "mean",
                "weights": "nomail.safetensors",
            },
            # Story vectors from the base model: the distilled encoder is tuned to topics and
            # separates stories badly (precision 0.88 at best vs 0.90 for base gte-small at 0.92).
            {"name": "gte", "base": "gte-small", "pooling": "mean"},
        ],
        "heads": {
            "news": {"name": "all", "encoders": ["nomail"]},
            "newsletter": {"name": "all", "encoders": ["nomail"]},
        },
        # τ picked on held-out public headlines only (0.45 best there), never on mail.
        "decode": {"tau": 0.45, "second_r": 0.4},
        "story": {"encoder": "gte", "cutoff": 0.92},
        "files": files,
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1))


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3])
