# Data model: Dev deploy automation

No database objects are added or changed. The feature touches these existing records.

- **Migration history (dev)**: Supabase's own table of applied migration versions. Read through the CLI, extended only by `db push`. Never edited by hand or repaired.
- **Run result** (per automation, per run): `{ automation: migrations|render|seed|auth, target: dev, status: applied|up-to-date|failed|skipped, details: string[], reason?: string }`. Rendered to the job summary; nothing is persisted outside GitHub.
- **Change set** (per push): which of the four path groups changed between the push's before and after commits.
