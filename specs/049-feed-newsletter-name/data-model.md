# Data model: spec 049

No data change. The feed card's existing view model (`FeedItemModel` in `packages/ui`) is unchanged: a newsletter's `source` is still the newsletter's name, and `kind: 'newsletter'` drives both the colors (spec 038) and the new screen-reader-only cue. No contract, schema or migration change.
