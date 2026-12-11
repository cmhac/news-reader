# Data Model: Back button on a single-source feed

No data changes. The feature reads the existing feed filter (`Filter` in `apps/client/src/data/feedApi.ts`, from the `?source=` or `?sender=` query) and shows the button when `filter.kind !== 'all'`. No table, schema, migration or contract type changes.
