"""`python -m news_reader_topics` (spec 113)."""

import sys

from .cli import main

if __name__ == "__main__":  # pragma: no cover - exercised by the Render job
    sys.exit(main())
