# Detection rules contract (worker-internal)

`detect(message) -> Detection(is_candidate, detected_as, rule)`; the first rule that fires wins.

| rule | fires when | detected_as |
|---|---|---|
| 1 | From, Return-Path or Sender domain is (a subdomain of) a listed platform domain | platform's value |
| 2 | From address contains `newsletter`, any case | `address` |
| 3 | a List-Id header is present | `other` |
| 4 | `newsletter` in the sender name, subject or any header except List-Unsubscribe(-Post) | `keyword` |
| 5 | body text or tag-stripped HTML has a marker | `keyword` |
| none | | `Detection(False)` |

Examples: `newsletter@headlineclub.org` + List-Id → (True, address, 2); `w@mail.substack.com` → (True, substack, 1); `newsletter@substack.com` → (True, substack, 1); `news@example.org`, plain body → not a candidate.
