# Contract: `gmail-approval` Edge Function, new action `score`

POST with the reader's session (the same as `token` and `measure`, spec 089).

Request: `{"action": "score", "candidates": [{"address": "...", "display_name": "...", "subject": "...", "snippet": "..."}]}`. 1 to 25 candidates; each string is capped at its contract length (address 320, name 200, subject 300, snippet 200).

Replies:
- 200 `{"version": "2026-12-17.1", "results": [{"score": 0.41, "suggest": true}, ...]}`, in the same order as the request.
- 400 `bad-request` / `too-many`; 401 `signed-out`; 503 `{"error": "model-unavailable"}` when the bundle cannot be loaded (the app falls back to rules only for that batch).

Nothing from the request is stored. The log line is `gmail-approval score <n> suggested <k> <owner8>`, with no addresses or text.
