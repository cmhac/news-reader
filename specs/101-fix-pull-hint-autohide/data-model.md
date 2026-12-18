# Data model: Auto-hide the pull-to-refresh hint

No stored data. One in-memory flag in the feed page: `hintExpired`, true from 3 seconds after a pull's hint appears until the pull distance returns to zero.
