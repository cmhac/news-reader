# Results: native shells CI job times (spec 027, FR-022)

Measured on PR 40's first passing runs of each job, Dec 10, 2026. Times are wall clock from the GitHub Actions jobs API (job start to job end).

| Job | Runner | Run | Total | Build step | Smoke step |
| --- | --- | --- | --- | --- | --- |
| iOS shell | macos-15 | 48637918966 (6135457) | 8m04s | 2m25s (web build + Xcode simulator build) | 3m40s (boot simulator, install, launch, wait for the web view) |
| iOS shell | macos-15 | 48641550911 (bcf27b4) | 7m58s | 1m46s | 5m01s |
| Android shell | ubuntu-24.04 | 48641550911 (bcf27b4) | 4m02s | 1m55s (web build + Gradle debug APK) | 1m32s (boot emulator, install, launch, CDP check) |
| Desktop shell | ubuntu-24.04 | 48649089925 (ec883ac) | 1m11s | 33s for web build, Electron download and smoke test together (one step) | |

## Against phase 0

Phase 0's sample (`docs/experiments/phase0-results.md`) measured iOS at 109 to 128 s and Android at 260 to 302 s for a one-page app. The real shells take about 8 minutes on iOS, roughly four times the sample. The web build and the larger Capacitor Xcode build add about a minute. The rest is the simulator: boot plus first launch is 3.5 to 5 minutes. Android takes about 4 minutes, close to the sample's 260 to 302 s. The desktop job takes about a minute. All three are well inside SC-001 and SC-002 (15 minutes for Android and iOS, 5 for desktop). The desktop job needed one fix on the runner: Electron did not exit after the test, so the test now kills Electron's process group if it has not exited 10 s after quitting.

## Implied iOS cost

GitHub bills the standard macOS runner at $0.062 a minute and the Linux 2-core runner at $0.006 a minute ([GitHub docs](https://docs.github.com/en/billing/reference/actions-runner-pricing), checked Dec 10, 2026). The Free plan's monthly allowance is $12 (phase 0 results). Assuming each job rounds up to whole minutes, one iOS run costs 8 to 9 minutes, or $0.50 to $0.56.

| Policy (decided Dec 7) | Runs a month (assumed) | Minutes | Cost |
| --- | --- | --- | --- |
| Weekly on main | 4.3 | 39 | $2.40 |
| Release tags `v*` | 2 | 18 | $1.12 |
| Pushes to PRs labelled `ios` | 10 | 90 | $5.58 |
| Total | 16.3 | 147 | $9.10 |

That fits inside the $12 allowance with some room. Every push to a labelled PR runs the iOS job again (PR 40 ran it three times), so the label should go only on PRs that change `apps/client/ios` or native behaviour, as CLAUDE.md says. Nightly runs would cost about $17 a month (30 × 9 × $0.062), over the allowance, which confirms the Dec 7 decision. Android and desktop on Linux cost about 2 to 3 cents a run.
