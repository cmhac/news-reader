/** The route every UI recording takes, shared by every message that tells a thread what to do. */
export const RECORDING_STEPS: readonly string[] = [
  'Commit your frontend changes, then record: pnpm record:ui',
  'Publish .recordings/ (every file except manifest.json) as one Claude artifact with publish_files.',
  'Post the artifact link and the commit as a pull request comment: gh api repos/{owner}/{repo}/issues/{number}/comments -f body=... (REST, never GraphQL).',
  'Record the link locally: pnpm record:link <artifact link>',
];
