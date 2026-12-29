# The trends job

`python -m news_reader_news_bluesky trends [--dry-run]`, every 10 minutes as `trends-dev`.

1. Read the list and check its shape. **changed**: `trends` missing or not a list, or more than half of its rows without a name, topic or readable link. **gone**: 404 or 501, or XRPC `MethodNotImplemented`. **other**: anything else, an empty list, or the same list for 2 hours.
2. Read each trend's posts. An unknown feed (400) is a missed read of that trend. If more than half fail, the pass fails.
3. Turn posts into articles by outlet, and unknown sites with how many trends and people link to them.
4. Store trends and articles, then count misses. A trend whose posts couldn't be read is not a miss.
5. Check at most 30 unknown sites: those most linked first. New outlets' articles are stored on the next pass.
6. Record the pass. Errors go to `pipeline_errors` as service `trends`.

Exit codes: 0 worked, 1 failed, 2 bad options or settings. The log and the run summary hold counts only, never a post, a handle or a trend's links.
