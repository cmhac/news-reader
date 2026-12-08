import { changedAgainstBase, pushedFiles, stagedFiles } from './changed-files.js';
import { loadScopes, SCOPES_FILE, scopesFor } from './scopes.js';

export interface Sources {
  staged: () => string[];
  pushed: () => string[];
  base: () => string[];
}

const real: Sources = {
  staged: () => stagedFiles(),
  pushed: () => pushedFiles(),
  base: () => changedAgainstBase(),
};

export async function main(args: string[], src: Sources = real): Promise<number> {
  const mode = args[0]?.replace(/^--/, '');
  if (mode !== 'staged' && mode !== 'pushed' && mode !== 'base') {
    console.error('Usage: pnpm gate scopes --staged | --pushed | --base');
    return 2;
  }
  console.log(JSON.stringify(scopesFor(src[mode](), loadScopes(SCOPES_FILE))));
  return 0;
}
