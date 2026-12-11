# Quickstart: check that previews stay off

1. Gate: `pnpm gate deploy-config` passes; `pnpm --filter tooling test -- deploy-config` covers each broken settings case.
2. Push any commit to a feature branch. With the Vercel connector, `list_deployments` for project `news-reader-dev` shows no new deployment for that branch, and the commit has no "Vercel" status.
3. Merge a pull request to `main` (after the temporary Ignored Build Step is cleared): one production deployment appears.
4. GitHub ruleset `default`: required checks list only "CI summary".
5. Dashboard check by hand: news-reader-dev, Settings, Git (or Build and Deployment): preview deployments are off and Ignored Build Step is "Automatic".
