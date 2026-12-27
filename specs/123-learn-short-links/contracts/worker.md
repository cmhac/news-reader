# News job

- `Resolver.resolve(url, learned)`: follows a known service. Returns the first address that isn't one, or None.
- `Resolver.ask(url, learned)`: asks an unknown address. Returns `led` with an address, `page` or `failed`.
- Both: Location header only, 5 requests a link, 10 seconds a request in total, 1 second between requests to a host, no cookies or keys, public addresses and ports 80 and 443 only.
- Limits in `ingest.py`: 10 unknown addresses a pass, 3 links an address, 60 short links a recovery read, 7 days.
- The printed report adds one line: `ingest: short-link services learned <hosts>; set aside <hosts>`, only when there are any. Never a full link.
