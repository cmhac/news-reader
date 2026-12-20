"""Build step for the one-off Render timing test (Wave 5 topic labels).

Downloads public embedding models into ./models during the build, plus half-precision copies,
so runs never download from Hugging Face. No project data, no secrets.
"""

import os

import torch
from huggingface_hub import snapshot_download
from sentence_transformers import SentenceTransformer

MODELS = {
    "bgelarge": "BAAI/bge-large-en-v1.5",
    "mxbai": "mixedbread-ai/mxbai-embed-large-v1",
    "gtesmall": "thenlper/gte-small",
}
os.makedirs("models", exist_ok=True)
for tag, name in MODELS.items():
    path = snapshot_download(name, local_dir=f"models/{tag}", allow_patterns=["*.json", "*.txt", "*.safetensors", "1_Pooling/*", "modules.json"])
    m = SentenceTransformer(path, device="cpu")
    m.half().save(f"models/{tag}-fp16", safe_serialization=True)
    print("prepared", tag, flush=True)
print("torch", torch.__version__)
