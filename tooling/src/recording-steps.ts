/** The route every UI recording takes, shared by every message that tells a thread what to do. */
export const RECORDING_STEPS: readonly string[] = [
  "Commit your screen changes, then record only the changed flows, once: pnpm record:ui '/feed?rec=follow-topics'. Add --real-time only when the change directly modifies scrolling or animation.",
  'Publish .recordings/ (every file except manifest.json) as one Claude artifact with publish_files.',
  'Post the artifact link and the commit as a pull request comment: gh api repos/{owner}/{repo}/issues/{number}/comments -f body=... (REST, never GraphQL).',
  'Record the link locally: pnpm record:link <artifact link>',
];

/** What to do instead when frontend files changed but nothing on a screen did. */
export const NO_SCREEN_CHANGE_STEP =
  'If no screen changed, do not record: post a pull request comment with the line "No screen change: <reason>".';
