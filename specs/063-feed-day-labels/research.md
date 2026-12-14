# Research: Day labels on older feed timestamps

- **Decision**: count calendar days by comparing local dates (`new Date(y, m, d)` midnight of each, difference via `Math.round(ms / 86400000)`), so DST days of 23 or 25 hours still count as one day.
- **Rationale**: the spec requires local calendar boundaries; subtracting timestamps would break at midnight and DST.
- **Alternatives**: `Intl.RelativeTimeFormat` (says "yesterday" but "2 days ago" only with options, and cannot switch to short dates); a date library (new dependency for one function).
- **Short date**: `toLocaleDateString('en-US', {month:'short', day:'numeric'})`, plus `year:'numeric'` when the year differs.
- **Future-dated items** (negative day difference) fall back to the clock time.
- **Existing headings** (`dayLabel`) are untouched.
