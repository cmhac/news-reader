import { changedSince } from './changed-files.js';
import { createGitHub, getPaged, type GitHub } from './github.js';
import { formatFailure } from './message.js';
import { DRAFT_NOTE, frontendFiles, isDraft } from './qa-report.js';
import { NO_SCREEN_CHANGE_STEP, RECORDING_STEPS } from './recording-steps.js';
import { loadScopes, SCOPES_FILE, type ScopeConfig } from './scopes.js';

/** A claude.ai artifact link, the only accepted form of UI recording evidence in CI. */
export const ARTIFACT_LINK = /https:\/\/claude\.ai\/(?:public\/)?artifacts?\/[A-Za-z0-9_-]+/;

const WHOLE_LINK = new RegExp(`^${ARTIFACT_LINK.source}$`);

/** True when the whole text is one artifact link (used by `pnpm record:link`). */
export const isArtifactLink = (text: string): boolean => WHOLE_LINK.test(text);

export interface PrComment {
  body?: string | null;
}

export function findRecordingLink(comments: PrComment[]): string | null {
  for (const c of comments) {
    const m = ARTIFACT_LINK.exec(c.body ?? '');
    if (m) return m[0];
  }
  return null;
}

/** A line of its own, with a reason of at least 10 characters that is not the placeholder. */
const NO_SCREEN_CHANGE = /^[ \t*_]*No screen change:[ \t*_]*(?!<)(\S.{8,}\S)[ \t]*\r?$/im;

/** The reason given in a "No screen change" comment, which stands in for a recording (spec 129). */
export function findNoScreenChange(comments: PrComment[]): string | null {
  for (const c of comments) {
    const m = NO_SCREEN_CHANGE.exec(c.body ?? '');
    if (m) return m[1] as string;
  }
  return null;
}

export interface Deps {
  cfg: ScopeConfig;
  env: Record<string, string | undefined>;
  changed: (base: string) => string[];
  github: (token: string, repo: string) => GitHub;
  log: (m: string) => void;
}

/* v8 ignore start */
const real = (): Deps => ({
  cfg: loadScopes(SCOPES_FILE),
  env: process.env,
  changed: (base) => changedSince(base),
  github: (token, repo) => createGitHub({ token, repo }),
  log: (m) => console.log(m),
});
/* v8 ignore stop */

/**
 * CI version of the recording check. Recordings are Claude artifacts, so the evidence is a
 * pull request comment that links to one, or one that says no screen changed and why. Needs PR_NUMBER, GITHUB_REPOSITORY, GITHUB_TOKEN and
 * --base. Passes when no frontend file changed or when the run is not for a pull request.
 * Exit 0 pass, 1 no link, 2 could not check.
 */
export async function main(argv: string[], deps: Deps = real()): Promise<number> {
  const i = argv.indexOf('--base');
  const base = i >= 0 ? argv[i + 1] : undefined;
  if (!base) {
    console.error('Usage: pnpm gate recording-link --base <ref>');
    return 2;
  }
  if (frontendFiles(deps.changed(base), deps.cfg).length === 0) {
    deps.log('recording link: no frontend change');
    return 0;
  }
  const pr = deps.env.PR_NUMBER;
  if (!pr) {
    deps.log('recording link: not a pull request run, nothing to check');
    return 0;
  }
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo } = deps.env;
  if (!token || !repo) {
    console.error('recording link: GITHUB_TOKEN and GITHUB_REPOSITORY are required in CI');
    return 2;
  }
  const comments = await getPaged<PrComment>(
    deps.github(token, repo),
    `/repos/${repo}/issues/${pr}/comments?per_page=100`,
  );
  const link = findRecordingLink(comments);
  if (link) {
    deps.log(`recording link: found ${link}`);
    return 0;
  }
  const reason = findNoScreenChange(comments);
  if (reason) {
    deps.log(`recording link: not needed, a comment says no screen changed: ${reason}`);
    return 0;
  }
  console.error(
    formatFailure({
      check: 'UI recording: no claude.ai artifact link in a pull request comment',
      reproduce: 'pnpm gate recording-link --base origin/main (needs PR_NUMBER and a token)',
      fix: [...RECORDING_STEPS, NO_SCREEN_CHANGE_STEP, 'Then re-run the failed check.'],
      doNot: [
        'paste a link to anything but the recording artifact',
        'upload video files instead',
        'say no screen changed when one did',
      ],
    }),
  );
  if (isDraft(deps.env)) {
    console.error(DRAFT_NOTE);
    return 0;
  }
  return 1;
}
