import { describe, expect, it } from 'vitest';
import { demoAdminApi } from './demoAdmin';

const NOW = new Date('2026-12-15T15:00:00Z');
const draft = {
  name: 'A',
  slug: 'a-1',
  domain: 'a.test',
  homepage: 'https://a.test/',
  paywalled: false,
};

describe('demoAdminApi', () => {
  it('refuses everything for a reader who is not an administrator', async () => {
    const api = demoAdminApi(NOW, false);
    expect(await api.me()).toEqual({ admin: false, owner: false });
    await expect(api.outlets()).rejects.toThrow('Only an administrator can do that.');
  });

  it('checks outlet details like the server', async () => {
    const api = demoAdminApi(NOW);
    await expect(api.saveOutlet(null, { ...draft, slug: 'Bad Slug' })).rejects.toThrow(
      /short name may use lower-case letters/,
    );
    await expect(api.saveOutlet(null, { ...draft, slug: 'newsday' })).rejects.toThrow(
      /already uses the short name newsday/,
    );
    await expect(api.saveOutlet('missing', draft)).rejects.toThrow(/no longer listed/);
    await expect(api.removeOutlet('demo-outlet-1', 'chicago')).rejects.toThrow(/type the outlet/i);
  });

  it('refuses an account another outlet already has', async () => {
    const api = demoAdminApi(NOW);
    await expect(
      api.addAccount('demo-outlet-7', 'did:plc:acc-1', 'chicagotribune.com', 'unverified'),
    ).rejects.toThrow('That Bluesky account already belongs to Chicago Tribune');
    await expect(api.setAccountActive('missing', true)).rejects.toThrow(/no longer listed/);
  });

  it('keeps the owner and admin rules', async () => {
    const owner = demoAdminApi(NOW);
    await expect(owner.setAdmin('user-owner', false)).rejects.toThrow(/owner/i);
    await expect(owner.setAdmin('user-pat', true)).rejects.toThrow(/unsuspend the account/i);
    await expect(owner.suspend('user-sam')).rejects.toThrow(
      'Administrators cannot be suspended or deleted.',
    );
    await expect(owner.deleteUser('user-reader', 'someone@example.com')).rejects.toThrow(
      /type the account/i,
    );
    await expect(owner.unsuspend('nobody')).rejects.toThrow(/no longer exists/);
    const admin = demoAdminApi(NOW, true, false);
    expect(await admin.me()).toEqual({ admin: true, owner: false });
    await expect(admin.setAdmin('user-reader', true)).rejects.toThrow(/owner/i);
  });

  it('looks up the sample handles', async () => {
    const api = demoAdminApi(NOW);
    await expect(api.lookUp('')).rejects.toThrow();
    await expect(api.lookUp('offline.test')).rejects.toThrow();
    await expect(api.lookUp('nobody.example')).rejects.toThrow();
    expect((await api.lookUp('@houstonchronicle.com')).did).toBe('did:plc:demohouston');
    expect((await api.activity('did:plc:unknown')).linkCards).toBe(0);
    expect(await api.handleOf('did:plc:acc-1')).toBe('chicagotribune.com');
    expect(await api.handleOf('did:plc:none')).toBeNull();
    expect(await api.error('nope')).toBeNull();
    expect(await api.runAccounts('nope')).toEqual([]);
  });
});
