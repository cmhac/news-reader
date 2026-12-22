# Contract: private model bundle

Bucket `topic-models` (private, no policies, service role only), created by the migration. Chris uploads by hand (quickstart step 2); the repo never holds weights (FR-011).

```
topic-models/
  heavy/<version>/manifest.json
  heavy/<version>/ftnews.safetensors.part-000 …
  heavy/<version>/ftnode.safetensors.part-000 …
  heavy/<version>/heads.npz
  distilled/<version>/manifest.json
  distilled/<version>/nomail.safetensors.part-000 …
  distilled/<version>/heads.npz
```

## manifest.json

```json
{
  "model": "heavy",
  "version": "2026-12-22.1",
  "tree_version": "iptc-2026-10+nr.1",
  "base_encoders": [
    {"name": "bge-large", "repo": "BAAI/bge-large-en-v1.5", "revision": "d4aa6901d3a41ba39fb536a557fa166f842b0e09"},
    {"name": "mxbai", "repo": "mixedbread-ai/mxbai-embed-large-v1", "revision": "b33106f585b9ce46904ad7443a3b52b7a63e231c"},
    {"name": "gte-small", "repo": "thenlper/gte-small", "revision": "17e1f347d17fe144873b1201da91788898c639cd"}
  ],
  "files": [
    {"name": "ftnews.safetensors", "parts": ["ftnews.safetensors.part-000", "ftnews.safetensors.part-001"], "sha256": "<hex>", "base": "gte-small"},
    {"name": "heads.npz", "parts": ["heads.npz"], "sha256": "<hex>"}
  ],
  "decode": {"tau": 0.4, "second_a": 0.3, "second_r": 0.35},
  "story_cutoff": 0.0,
  "routing": {"news": ["bge-large", "ftnews", "mxbai", "ftnode"], "newsletter": ["bge-large", "ftnews"]}
}
```

`story_cutoff` is the re-tuned value for this model (research R4). Each part is at most 45 MB; parts are joined in order and the whole file's SHA-256 checked. `heads.npz` holds the head matrices and biases (`<head>_W`, `<head>_b`) and the ordered list of topic codes; codes not in `topics` fail the load.

The bundle is built from the spike's scratch work by `uv run --package news-reader-topics python -m news_reader_topics.build_bundle <spike dir> <out dir>` (needs the training group; not run in CI). The repo's `expected_versions.py` pins the versions the worker accepts.
