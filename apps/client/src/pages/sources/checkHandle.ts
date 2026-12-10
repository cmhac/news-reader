import { DirectoryError, type Directory, type Evidence } from '../../data/bluesky';
import type { Account } from '../../data/catalogueApi';

export type CheckOutcome =
  | { kind: 'cleared'; handle: string; evidence: Evidence }
  | { kind: 'updated'; handle: string; evidence: Evidence }
  | { kind: 'unresolved' };

/**
 * The command-line tool's `check --fix` (research R5): the stored handle leads back to the
 * account, or the account now uses a new handle with proof, or nothing can be stored.
 * Throws DirectoryError('unreachable') when Bluesky does not answer.
 */
export async function checkHandle(directory: Directory, account: Account): Promise<CheckOutcome> {
  if ((await directory.resolve(account.handle)) === account.did) {
    return { kind: 'cleared', handle: account.handle, evidence: account.evidence };
  }
  const current = await directory.handleOf(account.did);
  if (!current) return { kind: 'unresolved' };
  try {
    const found = await directory.lookUp(current, account.sourceDomain);
    if (found.did !== account.did || found.evidence === 'unverified') return { kind: 'unresolved' };
    return { kind: 'updated', handle: found.handle, evidence: found.evidence };
  } catch (error) {
    if (error instanceof DirectoryError && error.kind === 'unreachable') throw error;
    return { kind: 'unresolved' };
  }
}

export function outcomeMessage(outcome: CheckOutcome): string {
  if (outcome.kind === 'cleared')
    return `@${outcome.handle} leads to this account again. Reading resumes.`;
  if (outcome.kind === 'updated')
    return `The account now uses @${outcome.handle}. Stored, and reading resumes.`;
  return 'The handle no longer leads to this account. Remove it, or add the right account with the command-line tool.';
}
