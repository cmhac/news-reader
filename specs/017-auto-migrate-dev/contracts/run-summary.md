# Contract: run summary

Every automation job writes one block to `$GITHUB_STEP_SUMMARY`, in this shape, produced by `tooling/src/deploy/summary.ts`:

```
### <Automation> (dev): <applied | up to date | failed | skipped>
- <one line per migration / service / source / auth key, names only>
- Reason: <only for failed and skipped; names missing secrets, never values>
- Fix: <only for failed; what to do next>
```

Rules: secret values never appear (masked before use, and the summary builder rejects any line containing a masked value); failures include the database or service error text after redaction; a skipped run is only allowed when its change set is empty or the target is not dev.
