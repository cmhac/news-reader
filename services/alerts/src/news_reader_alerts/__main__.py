"""`python -m news_reader_alerts run` (spec 102)."""

import sys

from .cli import main

if __name__ == "__main__":  # pragma: no cover - exercised by the Render job
    sys.exit(main())
