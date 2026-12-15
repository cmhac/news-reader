# Research: Remove account controls from Sources

## Decision 1: Delete client code for account management, keep server functions

Rationale: Chris wants the controls gone and a proper admin app later. The server functions and the source-admin CLI already exist and stay. Dead client code would only rot.
Alternatives: hide behind a flag (rejected: clutter, nobody turns it on); delete server functions too (rejected: the admin app will use them, and a contract change is out of scope).

## Decision 2: Delete Check handle, health lines and the Bluesky directory client

Rationale: they live only inside the dropdown (Chris: remove it entirely). Confirm during implementation with a search that `Directory`, `checkHandle`, `Account` and `health` have no other users; anything still used stays.
Alternatives: keep Check handle on another screen (rejected: it is account management).

## Decision 3: Keep `when` (relative time) for the requests section

`AdminRequests` imports `when` from `health.ts`. It moves to its own small file so the rest of `health.ts` can go.

## Decision 4: No mockups

UI impact is minor and only removes elements from an existing screen, as the spec says.
