# Data Model: Followed outlets first

No data changes. The order is derived on the client from the outlet list (catalogue order) and each outlet's existing `hidden` flag from the unread counts. A short-lived in-memory map remembers the old group of a row whose change is being saved.
