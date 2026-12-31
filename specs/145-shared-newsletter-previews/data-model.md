# Data model: Link previews for shared newsletter links

No new table or column.

## Preview (returned by `shared_newsletter_preview`)

| Field | Meaning |
| --- | --- |
| sender_name | the sender's display name, else its address, cleaned (as on the page) |
| subject | the newsletter's subject, cleaned as on the page |
| image_url | the first featured picture's address if it is a remote address that cleaning leaves unchanged, else null |

Nothing is returned when the token is malformed, not live, or the newsletter body is gone.

## Card (built by the function, not stored)

title (subject, at most 70 characters), description ("From " plus sender name, at most 160), picture address, the link's own address, and the card type (large picture when a picture exists, small otherwise).
