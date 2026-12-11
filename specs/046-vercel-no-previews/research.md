# Research: Stop Vercel preview deployments

All facts checked Dec 11, 2026.

## R1. Which limit was hit

- Decision: treat the block as Vercel's Hobby limit `api-deployments-free-per-day`, 100 deployments per 86,400 seconds per team.
- Evidence: [Vercel limits](https://vercel.com/docs/limits) lists it ("Deployments per day (Free) ... 100 ... 86400"; Pro is 6,000). The connector listed 106 deployments of `news-reader-dev` in the 24 hours before 21:23Z: 89 previews (78 for commits that changed no frontend file), 16 production deploys from `main`, about 1 started by hand.

## R2. How to stop previews without spending deployments

- Decision: the project setting "preview deployments disabled" (`previewDeploymentsDisabled: true` through the Vercel API/connector), set Dec 11 at about 21:28Z.
- Evidence: this feature's first push (commit 39e2400, branch `046-vercel-no-previews`) created no deployment and no commit status.
- Alternatives rejected:
  - Ignored Build Step (including "only build previews for pull requests"): cancelled builds [still count toward the deployment limit](https://vercel.com/docs/project-configuration/project-settings#ignored-build-step).
  - Automatic skipping of unaffected monorepo projects: skipped builds [no longer count](https://vercel.com/changelog/skipped-monorepo-deployments-no-longer-count-against-limits), but files outside the pnpm workspaces (`specs/`, `.github/`, `tooling/` config) [count as global changes](https://vercel.com/docs/monorepos) and still deploy.
  - `git.deploymentEnabled` in `apps/client/vercel.json`: [works per branch](https://vercel.com/docs/project-configuration/git-configuration), but the file sits in the frontend scope, so editing it triggers the full frontend gates plus a required screen recording for a change with no screen, and it only takes effect once each branch carries the new file. The project setting covers every branch at once. Kept as a fallback if Vercel ever drops the project setting.
  - Deployment policies (`deploymentPolicy.deploymentSources`): Pro only (API answered `pro_plan_required`).
  - Vercel Pro ($20/month, 6,000 a day, [pricing](https://vercel.com/pricing)): Chris chose not to.

## R3. Recording the setting in the repository

- Decision: add `deploy/vercel-dev.project.json`, a record of the dev project's settings that matter (name, root directory, production branch, previews disabled, Git repository), modelled on the existing `deploy/vercel-prod.project.json`, and check it in the deploy-config gate.
- Rationale: the API cannot be read from CI without a token (CI uses no secrets, constitution IX), so the gate checks the record, and the setup guide says how to compare it with the dashboard and restore it.

## R4. Required checks

- Decision: "CI summary" is the only required check on `main`. Chris removed "Vercel" from ruleset 29110758 on Dec 11 (21:30Z); agents never edit branch protection (constitution II).
- Evidence: the ruleset listed `CI summary` (GitHub Actions) and `Vercel` (commit status, integration 8329). A commit Vercel never builds gets no status, which blocked PR 75 on Dec 11.
- Build coverage: CI's Android and desktop shell jobs run `pnpm native:web`, which runs the client's production build, on every frontend change (`package.json`, `.github/workflows/ci.yml`).

## R5. Temporary stop of main deploys (not in the repo)

- Decision: Ignored Build Step `exit 0` on the project from Dec 11 to Dec 12, set through the connector at Chris's request; cleared by setting it back to automatic (empty). Not recorded in the settings file, because it is temporary; the setup guide explains how to check and clear it.
