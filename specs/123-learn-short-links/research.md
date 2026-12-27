# Research: Learn short-link services

## R1. Refusing private addresses

**Decision**: a small `httpx` transport looks the name up itself, refuses the request unless every address it gets is public, then connects to the address it checked. The original name is kept for the `Host` header and the certificate check (`sni_hostname`, a documented `httpx` extension). Connections are not reused.

**Rationale**: checking the name and then letting the client look it up again leaves a gap in which the answer can change (DNS rebinding). OWASP's guidance is to connect only to validated addresses. Refusing when any address is private avoids choosing between them. Connections are not reused because two services can share an address, and a reused connection would carry the wrong certificate name.

**Public means**: `ipaddress.is_global`, not multicast, after unwrapping IPv4 inside IPv6. Addresses that carry IPv4 through translation (NAT64 `64:ff9b::/96`, 6to4, Teredo) are refused. Ports other than 80 and 443 are refused. It applies to known services too.

**Alternatives**: a proxy (new service to run); checking only the name (open to rebinding); replacing the client's private connection pool (depends on private code).

## R2. A time limit that covers the whole request

**Decision**: `asyncio.timeout(10)` around the name lookup, connection and response headers. Waiting one's turn (1 second between requests to a host) is outside it.

**Rationale**: `httpx` limits each wait for data, not the whole request, so an answer sent a byte at a time could hold the job.

## R3. What each answer means

| Answer from an unknown address | Result |
| --- | --- |
| Redirect that ends on the outlet's own site | Confirmed |
| A page (any 2xx) | Set aside at once |
| Redirect elsewhere, error, timeout, refused | Counts one link; set aside at the third |

From an unknown address the chain continues only to the same host (with or without `www.`, `http` or `https`) or a known service. Each link is asked once while the service is unconfirmed, so the tried links are stored (at most three). A post isn't put in the 24-hour queue for that; confirming the service reads it again (R5).

**Outages**: after a failed answer that address isn't asked again for the outlet in the same pass. The next pass tries another of the outlet's skipped links from the past week, and the third try waits at least 6 hours. Without this, one bad pass with three posts would set a good service aside.

## R4. Where the known services live

**Decision**: a table, filled by the migration with today's 11. The Python list stays as the starting set, and a test checks that the two match.

**Rationale**: Add outlet needs the list in the browser and the registry (spec 124) reads own or general, so the database must hold it. Keeping the Python list means the job still follows the 11 whatever the table holds.

**General**: `bit.ly`, `buff.ly`, `trib.al`, `mrf.lu`, `visitlink.me`, `dlvr.it`, `ow.ly`, `tinyurl.com`, `is.gd`, `ift.tt`, `lnkd.in`, `t.co`, `rebrand.ly`, `cutt.ly`, or any service confirmed for two outlets.

## R5. Reading a week again

**Decision**: `source_accounts.reread_requested_at`. When it is set, the next read goes back 7 days, but no further than 24 hours before the account was added, and clears it on success. The migration sets it for every account (FR-012). Confirming a service sets it for the outlet's accounts, and the account that taught it is read again in the same pass. Changing an outlet's domain sets it too, so the warning clears after a fix (SC-005).

**Limits**: one such read follows at most 60 short links. The rest wait: the mark stays, and links already followed are saved, so each pass gets further. The same mark covers links left over when a pass has asked its 10 unknown addresses.

**Counting**: posts from before the last read are not counted again. `item_posts` and `items` already ignore repeats, and an item's feed time is set once.

## R6. The warning's numbers

**Decision**: worked out when Admin loads: stories' posts (`item_posts`) plus skipped link posts (`skipped_links`) from the past 7 days, per account. More than half skipped, and at least 5 in all, is a warning.

**Rationale**: `account_runs` counts skips, but with no post or site, so it can't show where links went or drop a post that was later recovered.

**The site shown**: where the link led through a known service, or the link's own site otherwise.

## R7. Check again

**Decision**: the button clears the tried links and stamps `check_requested_at`. The next pass asks that site's skipped links from the past week, newest first, under the same limits (R3), and clears the stamp.

**Rationale**: waiting for a new post could take days for a quiet outlet.

## R8. Add outlet's note

Worked out in the browser from the posts it already loads. Reposts are left out, because they never become stories. The most common site is no longer used to fill in the domain when it looks like a short-link service.
