# Data model: Sender address in newsletter tagging

## SenderDetectedAs (contract enum, domain `public.sender_detected_as`)

| Value | Set by detection rule | Meaning |
|---|---|---|
| `substack` | 1 | From, Return-Path or Sender domain is Substack |
| `beehiiv` | 1 | ... is beehiiv |
| `address` | 2 (new) | the From address contains "newsletter" (any case) |
| `other` | 1 or 3 | another listed platform domain, or a List-Id header |
| `keyword` | 4 or 5 | "newsletter" in name, subject or another header, or a body marker |

Change: `address` added. No other field, table or rule changes. `newsletter_senders.detected_as` keeps its type (the domain); existing rows keep their values.
Versions: schema x-version 1.1.0; contract VERSION 2.1.0.
