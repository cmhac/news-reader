# Contract: UI (spec 044)

`@news-reader/ui` `FeedItemModel`:

- New optional `images?: { src: string; alt: string }[]` (1–3), used by newsletter items (articles keep `image`).
- `variant: 'lead' | 'compact'` now applies to newsletters too.

`FeedItem` renders, for an article with `image` or a newsletter with `images`:

- lead: the picture area above the text at the news lead shape, 16:10 (`.nr-feed-item__lead-image`), a collage grid when 2–3;
- compact: the 76 px square thumbnail (`.nr-feed-item__thumb`), a collage grid when 2–3;
- collage: 2 = two equal columns; 3 = one large cell spanning both rows plus two small (lead: 2fr/1fr columns; thumb: 1fr/1fr);
- each picture: `referrerPolicy="no-referrer"`, `loading="lazy"`, `decoding="async"`, `alt=""`; dropped on error or when it loads smaller than 300 × 150; no pictures left = no picture area.

Client `toView(entry, now, first)`: a newsletter entry with `featured_images` maps them to `images` (signed URL for `storage_path`), and `variant: first ? 'lead' : 'compact'`.
