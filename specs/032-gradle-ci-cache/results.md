# Results: Cache Android build dependencies in CI

Measured from the "Android shell" job logs on PR 45.

| | Run 1, d7f44a6 (no copies yet) | Run 2, 68b9ba3 |
| --- | --- | --- |
| Gradle copy | miss, saved (0.44 GB compressed) | exact hit, restored in 5 s |
| Gradle build (`BUILD SUCCESSFUL in`) | 1 min 13 s | 48 s (34% less, SC-002 met) |
| System image | miss: `sdkmanager` download 31 s, saved (1.65 GB) | hit, restored in 23 s |
| Emulator and snapshot | miss: made and saved, but the smoke step could not load the snapshot ("different AVD configuration", research R7) and cold booted in 26 s (1.73 GB saved) | miss on the new `s2` key (by design after the fix): made in 53 s, then the smoke step loaded the snapshot in 0.6 s and booted in 1.9 s |
| Smoke step start to smoke test start | 32 s (cold boot) | 6 s (SC-005 met: 81% less) |
| Whole job | 5 min 03 s | 3 min 28 s |

Notes:

- SC-001: Gradle does not log individual downloads at the default log level, so the log cannot show "zero downloads". What it shows is an exact-key restore and a 25 s shorter build with no network-dependent failures.
- SC-004: the three Android copies are 3.82 GB. The system image copy saves about 8 s per run for 1.65 GB; Chris chose to keep it (Dec 10), and SC-004's Android figure became 4 GB within the 7 GB total.
- A run with every copy present (no snapshot step) has not happened yet on this PR; the next push that touches the Android job will show it.
