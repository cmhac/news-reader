# Database functions

| Function | Who | Does |
| --- | --- | --- |
| `learn_short_link_service(p_source_id, p_host, p_link, p_general, p_reread)` | service role | In one step: adds the service, confirms it for the outlet, makes it general at the second outlet, and asks for the outlet's accounts to be read again when `p_reread` |
| `admin_accounts()` | admin | Adds `link_posts`, `links_skipped`, `skipped_site`, `site_check` (`requested`, `unconfirmed` or null) |
| `admin_sources()` | admin | Adds `short_links text[]`: confirmed services, in order |
| `admin_short_link_services()` | admin | Known hosts |
| `admin_check_short_link(p_source_id, p_host)` | admin | Check again. `P0002` when there is nothing to check |

`links_skipped` and `link_posts` cover the past 7 days. `skipped_site` is the most common site among the skipped posts. `site_check` is null when the outlet has no unconfirmed record for that site.

Trigger: changing `sources.domain` sets `reread_requested_at` on the outlet's accounts.
