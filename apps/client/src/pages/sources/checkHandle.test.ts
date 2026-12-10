import { describe, expect, it } from 'vitest';
import { DirectoryError, type Directory } from '../../data/bluesky';
import { demoAccounts, demoDirectory } from '../../data/demoCatalogue';
import { checkHandle, outcomeMessage } from './checkHandle';

const NOW = new Date('2026-12-10T19:00:00Z');
const tampa = demoAccounts(NOW).find((a) => a.handleMismatchSince)!;

const dir = (over: Partial<Directory>): Directory => ({ ...demoDirectory(), ...over });

describe('checkHandle', () => {
  it('stores the new handle when the account moved to one with proof', async () => {
    const outcome = await checkHandle(demoDirectory(), tampa);
    expect(outcome).toEqual({ kind: 'updated', handle: 'tampabay.com', evidence: 'domain_handle' });
    expect(outcomeMessage(outcome)).toBe(
      'The account now uses @tampabay.com. Stored, and reading resumes.',
    );
  });

  it('clears the problem when the old handle leads back to the account', async () => {
    const outcome = await checkHandle(dir({ resolve: async () => tampa.did }), tampa);
    expect(outcome.kind).toBe('cleared');
    expect(outcomeMessage(outcome)).toMatch(/leads to this account again/);
  });

  it('changes nothing when Bluesky has no account or no proof', async () => {
    expect(await checkHandle(dir({ handleOf: async () => null }), tampa)).toEqual({
      kind: 'unresolved',
    });
    const unverified = dir({
      lookUp: async () => ({
        handle: 'x.bsky.social',
        did: tampa.did,
        evidence: 'unverified',
        displayName: null,
        avatar: null,
      }),
    });
    expect((await checkHandle(unverified, tampa)).kind).toBe('unresolved');
    const other = dir({
      lookUp: async () => ({
        handle: 'tampabay.com',
        did: 'did:plc:other',
        evidence: 'domain_handle',
        displayName: null,
        avatar: null,
      }),
    });
    expect((await checkHandle(other, tampa)).kind).toBe('unresolved');
    const noName = dir({
      lookUp: () => Promise.reject(new DirectoryError('no_name_back')),
    });
    const outcome = await checkHandle(noName, tampa);
    expect(outcomeMessage(outcome)).toMatch(
      /Remove it, or add the right account with the command-line tool\./,
    );
  });

  it('passes on Bluesky being unreachable', async () => {
    const down = dir({ lookUp: () => Promise.reject(new DirectoryError('unreachable')) });
    await expect(checkHandle(down, tampa)).rejects.toMatchObject({ kind: 'unreachable' });
  });
});
