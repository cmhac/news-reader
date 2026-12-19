# Database contract: Save news articles

Migration replaces policy `reader_saved_items_insert` with: owner is the caller AND the item exists AND (it is a news item OR it is a newsletter owned by the caller). No change to SELECT, DELETE, grants, views or triggers. Schema descriptions for `reader-saved-item` and `feed-entry.saved_at` stop saying "newsletter only"; their `x-version` and `packages/contracts/VERSION` rise (minor).
