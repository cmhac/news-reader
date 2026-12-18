"""The model bundle version this code expects (spec 095 R5).

The bundle itself lives in the private Storage bucket ``classifier-models`` as
``newsletter-sender/<VERSION>.json``. Bumping this pins a new model and needs Chris's review;
``packages/gmail-edge/src/classifier/version.ts`` is generated from it (``newsletter-model
version-ts``) and a test keeps the two equal.
"""

VERSION = "2026-12-17.1"
BUCKET = "classifier-models"
OBJECT_PREFIX = "newsletter-sender/"


def object_path(version: str = VERSION) -> str:
    return f"{OBJECT_PREFIX}{version}.json"
