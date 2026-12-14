import { scrubGitEnv } from '../src/clean-git-env.js';

// Every tooling test file starts with a clean git environment (spec 070), so a throwaway repo
// never reaches the real repository when the tests run inside a git hook in a linked worktree.
scrubGitEnv();
