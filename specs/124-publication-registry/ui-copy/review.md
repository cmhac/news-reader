# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

75 lines, 21 words before and 427 after. `[…]` is a value filled in by the app.

## What was checked

- Read every line on the sample screens at desktop and phone width in light, dark and e-ink, and checked each claim against the code: scrambled account IDs are deleted after 7 days (the news job's prune), the picture address holds one sharer's account ID (link card picture), removing a story deletes it for every reader and only the outlet's own post can bring it back, removing a domain keeps stories already added, and the job runs every 10 minutes.
- The suggested-domain line was shortened from the mockup to fit the limit and says 'skipped', the word the outlet list already uses.
- The Domain row left the facts because the Domains list shows it.
- The messages in the migration are shown in Admin with a capital first letter, or as they are when they start with a web address.
- Limits, times and what is deleted were kept.
- Chris took out the off, trial and on setting, so its labels, the trial list and its empty text are gone. The shared-links screen says only how many people it takes and what was added.
- "Added automatically" shows only on domains the news job added (source_domains.added_by = automatic). An administrator can remove one, and the database then keeps it from coming back.
- "It keeps nothing from posts that do not link to an outlet in News reader" was checked against shares.py: a post with no outlet's link is dropped in memory.

## apps/client/src/pages/Privacy.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Stories people share on Bluesky | new |
|  | To find stories an outlet has not posted itself, News reader reads public posts on Bluesky and counts how many different people link to each story. It keeps nothing from posts that do not link to an outlet in News reader. | new |
|  | To count each person once, it keeps a scrambled form of their Bluesky account ID for up to 7 days, with the time and the headline and summary from the link’s preview. Nobody can match it to an account without a secret key that only our server has. After that, only the number of people stays. Names, handles and what people wrote are never stored or shown. | new |
|  | There is one exception. The picture on a story added this way loads from Bluesky, and its web address contains the public account ID of one person who shared the story. | new |

## apps/client/src/pages/admin/AddDomain.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Domain added | new |
|  | Domain left out | new |
|  | Add domain | new |
|  | Domain or section | new |
|  | Like hcn.org or nytimes.com/athletic | new |
|  | Stories there | new |
|  | Belong to […] | new |
|  | Leave out | new |

## apps/client/src/pages/admin/AddOutlet.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Its posts also link to | new |
|  | […] of […] links | new |
|  | Choose the ones that are this outlet’s | new |
|  | Adding… | new |

## apps/client/src/pages/admin/Domains.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Domains[…] | new |
|  | Main domain | new |
|  | Added automatically | new |
|  | Left out | new |
|  | Remove […] | new |
|  | Removed […]. Stories already added stay. | new |
|  | Suggested domain […] | new |
|  | […] is in […] of its […] recent links. Is it this outlet’s? | new |
|  | […] is in […] of its […] recent links, all skipped. Is it this outlet’s? | new |
|  | Add domain | new |
|  | Added […]. Its stories arrive within about 10 minutes. | new |
|  | Ignore | new |
|  | Ignore […] | new |
|  | Ignored […] | new |
|  | Keep links to other sites | new |
|  | For outlets that recommend stories elsewhere | new |
|  | + Add domain | new |

## apps/client/src/pages/admin/EditOutlet.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Cancel | new |

## apps/client/src/pages/admin/OutletDetail.tsx

| Before | After | Decision |
| --- | --- | --- |
| Domain |  | delete |
| No accounts, so no stories arrive. Add its Bluesky account. | No accounts. Stories come from shared links only. | new |
|  | Remove | new |

## apps/client/src/pages/admin/OutletsTab.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | See runs | new |

## apps/client/src/pages/admin/RunDetail.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Shared links | new |
|  | All of Bluesky | new |
|  | Not read: […] to […] | new |

## apps/client/src/pages/admin/SharedLinks.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Shared links | new |
|  | Stories people share | new |

## apps/client/src/pages/admin/SharedStories.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Story removed | new |
|  | Shared links | new |
|  | People who must share a story | new |
|  | […] people […] | new |
|  | Added · […] | new |
|  | Added | new |
|  | shared links | new |
|  | No stories added yet | new |
|  | […] people · […] | new |
|  | Remove | new |
|  | Remove […] | new |
|  | Show more | new |
|  | […] This deletes it for every reader. It comes back only if […] posts it. | new |
|  | Remove this story? | new |
|  | Remove story | new |

## apps/client/src/pages/admin/format.ts

| Before | After | Decision |
| --- | --- | --- |
| Not read: no active account |  | delete |
|  | Shared links only | new |
|  | 1 story a day | new |
|  | […] stories a day | new |
|  | Added at […] people | new |
|  | Shared links haven’t been read since […]. Next try within 10 minutes. | new |
| Not read: no active account | […] […] read | new |
|  | […] […] matched | new |
|  | […] […] added | new |

## supabase/migrations/20261227200000_publication_registry.sql

| Before | After | Decision |
| --- | --- | --- |
|  | […] already belongs to […] | new |
|  | that outlet is no longer listed | new |
|  | enter a web address, like example.com or example.com/sports | new |
|  | […] is already in this list | new |
|  | change the main domain in Edit outlet | new |
|  | that domain is no longer in the list | new |
|  | choose 2, 3, 4, 5 or 10 people | new |
|  | that story is no longer in the list | new |
