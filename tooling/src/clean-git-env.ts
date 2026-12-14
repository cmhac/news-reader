/**
 * Git variables that point git at a particular repository. Git sets them when it runs a hook from
 * a linked worktree, so a throwaway repo created by a test would otherwise act on the real one.
 */
export const GIT_REDIRECT_VARS = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_COMMON_DIR',
  'GIT_OBJECT_DIRECTORY',
  'GIT_PREFIX',
] as const;

/** A copy of `env` without the variables that redirect git. */
export function cleanGitEnv(
  env: Record<string, string | undefined>,
): Record<string, string | undefined> {
  const copy = { ...env };
  for (const name of GIT_REDIRECT_VARS) delete copy[name];
  return copy;
}

/** Remove the redirecting variables from this process, so child git commands inherit a clean environment. */
export function scrubGitEnv(): void {
  for (const name of GIT_REDIRECT_VARS) delete process.env[name];
}
