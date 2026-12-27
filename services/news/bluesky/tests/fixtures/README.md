# Fixtures

Recorded on Dec 9, 2026 from Bluesky's public, keyless API (`public.api.bsky.app`) and from the link shorteners, with a one-off script kept outside the repo. Each file is trimmed to the fields the code reads. No test contacts a live service.

| File                    | What it holds                                                                                                                                                                                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `posts.json`            | 20 real feed entries from `app.bsky.feed.getAuthorFeed` (`filter=posts_and_author_threads`), each with the account's handle and the outlet's domain. The name says which case it covers                                                                                                            |
| `redirects.json`        | 13 real redirect chains, one per shortener on the reviewed list, as `[address, status, Location]` per request. The last `Location` is the first address off the list; it was read from the header and never requested. `nyti.ms`, `on.wsj.com` and the `visitlink.me` subdomains take two requests |
| `identity.json`         | Real `com.atproto.identity.resolveHandle` and `app.bsky.actor.getProfile` answers for the five seed accounts, one second account, and a handle that does not resolve                                                                                                                               |
| `unknown_services.json` | The 10 short-link services missing from the first list (spec 123), recorded Dec 27, 2026 from 67 outlets' posts: the outlet's domain and the real redirect chain, in the same form as `redirects.json`                                                                                             |
| `other_site_links.json` | Links to ordinary sites from the same posts, as `[outlet domain, address]`. None may be asked. Queries were removed or replaced                                                                                                                                                                    |

## Cases that are derived, not recorded

None of the roughly 3,800 posts read on Dec 9 showed these cases, so the tests build them by changing a recorded post, and say so where they do:

- a quote post that carries its own link card (`app.bsky.embed.recordWithMedia#view`);
- a card whose link is off the outlet's domain;
- the same story shared by two accounts of one source;
- a reply to another account (the `posts_and_author_threads` filter returned none; it did return replies inside the account's own threads, which confirms the assumption in research R2).

A "slow down" answer (HTTP 429) is built by hand, because getting a real one would mean flooding the service. The public API sent no rate-limit headers on normal answers on Dec 9, so the client accepts either `Retry-After` or `RateLimit-Reset`.

Post times are moved relative to the test clock so the posts fall inside the reading window; everything else is as recorded.

`shares.json` holds stream records of the kinds strangers post (spec 124). Every account, address and headline is made up; only the shape is real.
