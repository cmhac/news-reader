"""One-off Render timing test (Wave 5 topic labels). Public models, synthetic text, no data, no secrets.

Prints when Python started, model load times, per-item speed and peak memory for:
heavy (bge-large + mxbai + 2x gte-small) in fp32 and fp16, and one gte-small (distilled stand-in).
"""

import random
import resource
import sys
import time
from datetime import datetime, timezone

T0 = time.time()
print("python started", datetime.now(timezone.utc).isoformat(), flush=True)
import torch  # noqa: E402
from sentence_transformers import SentenceTransformer  # noqa: E402

print(f"imports {time.time() - T0:.1f}s threads {torch.get_num_threads()}", flush=True)
MODE = sys.argv[1] if len(sys.argv) > 1 else "all"
N_NEWS, N_SECS = 262, 600  # about 10 users' daily volume
rnd = random.Random(1)
WORDS = ("city council vote budget school police court election health hospital weather storm team game season "
         "market price company workers union housing rent transit bridge water climate energy policy senator mayor "
         "museum film music restaurant chef recipe garden travel airport science study research report").split()


def text(n):
    return " ".join(rnd.choice(WORDS) for _ in range(n)).capitalize() + "."


ITEMS = [text(40) for _ in range(N_NEWS)] + [text(140) for _ in range(N_SECS)]


def peak_mb():
    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024


def run(label, tags, suffix):
    t = time.time()
    models = [SentenceTransformer(f"models/{tag}{suffix}", device="cpu") for tag in tags]
    for m in models:
        m.float()  # fp16 copies are for smaller files only; compute stays fp32
        m.max_seq_length = 256
    load = time.time() - t
    t = time.time()
    for m in models:
        m.encode(ITEMS, batch_size=16, normalize_embeddings=True)
    per = (time.time() - t) / len(ITEMS)
    print(f"RESULT {label}: load {load:.1f}s, {per * 1000:.0f} ms/item, {len(ITEMS)} items {per * len(ITEMS):.0f}s, peak {peak_mb():.0f} MB", flush=True)
    del models


if MODE in ("all", "small"):
    run("distilled stand-in (1x gte-small fp32)", ["gtesmall"], "")
if MODE in ("all", "heavy16"):
    run("heavy fp16", ["bgelarge", "mxbai", "gtesmall", "gtesmall"], "-fp16")
if MODE in ("all", "heavy"):
    run("heavy fp32", ["bgelarge", "mxbai", "gtesmall", "gtesmall"], "")
print(f"total {time.time() - T0:.1f}s", flush=True)
