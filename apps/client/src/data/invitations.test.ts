import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import {
  demoInvitationsApi,
  explainInvitation,
  InvitationError,
  sentLine,
  supabaseInvitationsApi,
} from './invitations';

type Invoke = (
  name: string,
  opts: { body: unknown },
) => Promise<{ data?: unknown; error?: unknown }>;
type Rpc = (fn: string, args?: unknown) => Promise<{ data?: unknown; error?: unknown }>;

const client = (invoke: Invoke, rpc: Rpc = async () => ({ data: null, error: null })) =>
  ({ functions: { invoke: vi.fn(invoke) }, rpc: vi.fn(rpc) }) as unknown as SupabaseClient & {
    functions: { invoke: ReturnType<typeof vi.fn> };
    rpc: ReturnType<typeof vi.fn>;
  };
const failing = (status: number, body: unknown) => ({
  data: null,
  error: { context: new Response(JSON.stringify(body), { status }) },
});

describe('explainInvitation and sentLine (spec 096)', () => {
  it('words every refusal', () => {
    expect(explainInvitation('bad_email')).toMatch(/full email address/);
    expect(explainInvitation('has_account', ' Jo@Example.com ')).toBe(
      'jo@example.com already has an account. Nothing was sent.',
    );
    expect(explainInvitation('has_account')).toBe(
      'That address already has an account. Nothing was sent.',
    );
    expect(explainInvitation('already_invited', 'a@b.co')).toBe(
      'a@b.co already has an invitation. Use Resend on it instead.',
    );
    expect(explainInvitation('not_found')).toMatch(/no longer open/);
    expect(explainInvitation('admin')).toMatch(/administrator/);
    expect(explainInvitation('owner')).toMatch(/Only the owner/);
    expect(explainInvitation('signed-out')).toMatch(/signed out/);
    expect(explainInvitation('anything')).toMatch(/Could not reach the server/);
  });

  it('says whether the email went', () => {
    expect(sentLine({ email: 'a@b.co', sent: true })).toBe('Invitation sent to a@b.co.');
    expect(sentLine({ email: 'a@b.co', sent: false, reason: 'limit' })).toMatch(/Too many emails/);
    expect(sentLine({ email: 'a@b.co', sent: false })).toMatch(/Couldn’t reach the email service/);
  });
});

describe('supabaseInvitationsApi', () => {
  it('invites and resends through the function', async () => {
    const c = client(async (_n, { body }) =>
      (body as { action: string }).action === 'invite'
        ? { data: { invitation: { email: 'a@b.co' }, sent: true }, error: null }
        : { data: { sent: false, reason: 'limit' }, error: null },
    );
    const api = supabaseInvitationsApi(c);
    expect(await api.invite(' A@B.co ')).toEqual({ email: 'a@b.co', sent: true });
    expect(c.functions.invoke).toHaveBeenCalledWith('invitations', {
      body: { action: 'invite', email: ' A@B.co ' },
    });
    expect(await api.resendInvitation('i1')).toEqual({ email: '', sent: false, reason: 'limit' });
  });

  it('reads an unsent email without a reason as unavailable, and no data as unsent', async () => {
    const api = supabaseInvitationsApi(
      client(async () => ({ data: { sent: false }, error: null })),
    );
    expect(await api.invite('a@b.co')).toEqual({
      email: 'a@b.co',
      sent: false,
      reason: 'unavailable',
    });
    const none = supabaseInvitationsApi(client(async () => ({ data: null, error: null })));
    expect((await none.invite('a@b.co')).sent).toBe(false);
  });

  it('explains the function’s refusals', async () => {
    const cases: [unknown, RegExp][] = [
      [failing(400, { error: 'already_invited' }), /already has an invitation/],
      [failing(401, {}), /signed out/],
      [failing(500, { error: 7 }), /Could not reach/],
      [
        { data: null, error: { context: new Response('not json', { status: 500 }) } },
        /Could not reach/,
      ],
      [{ data: null, error: new Error('network') }, /Could not reach/],
    ];
    for (const [result, words] of cases) {
      const api = supabaseInvitationsApi(client(async () => result as never));
      await expect(api.invite('a@b.co')).rejects.toThrow(words);
    }
    const thrown = supabaseInvitationsApi(
      client(async () => {
        throw new Error('offline');
      }),
    );
    await expect(thrown.invite('a@b.co')).rejects.toBeInstanceOf(InvitationError);
  });

  it('lists invitations and reads the setting through the database', async () => {
    const rpc: Rpc = async (fn) => {
      if (fn === 'admin_invitations') {
        return {
          data: [
            {
              id: 'i1',
              email: 'a@b.co',
              invited_by_email: null,
              invited_at: 't0',
              expires_at: 't1',
              last_sent_at: null,
              send_failed: true,
              accepted_at: null,
              state: 'waiting',
            },
            {
              id: 'i2',
              email: 'c@d.co',
              invited_by_email: 'me@x.co',
              invited_at: 't0',
              expires_at: 't1',
              last_sent_at: 't0',
              send_failed: false,
              accepted_at: 't2',
              state: 'accepted',
            },
          ],
          error: null,
        };
      }
      if (fn === 'admin_signup_settings') return { data: [{ invite_only: false }], error: null };
      return { data: null, error: null };
    };
    const c = client(async () => ({}), rpc);
    const api = supabaseInvitationsApi(c);
    expect(await api.invitations()).toEqual([
      {
        id: 'i1',
        email: 'a@b.co',
        invitedByEmail: null,
        invitedAt: 't0',
        expiresAt: 't1',
        lastSentAt: null,
        sendFailed: true,
        acceptedAt: null,
        state: 'waiting',
      },
      {
        id: 'i2',
        email: 'c@d.co',
        invitedByEmail: 'me@x.co',
        invitedAt: 't0',
        expiresAt: 't1',
        lastSentAt: 't0',
        sendFailed: false,
        acceptedAt: 't2',
        state: 'accepted',
      },
    ]);
    expect(await api.signupSettings()).toEqual({ inviteOnly: false });
    await api.setInviteOnly(true);
    expect(c.rpc).toHaveBeenCalledWith('admin_set_invite_only', { p_on: true });
    await api.cancelInvitation('i1');
    expect(c.rpc).toHaveBeenCalledWith('admin_cancel_invitation', { p_id: 'i1' });
  });

  it('treats no rows as an empty list and invite-only on', async () => {
    const api = supabaseInvitationsApi(client(async () => ({})));
    expect(await api.invitations()).toEqual([]);
    expect(await api.signupSettings()).toEqual({ inviteOnly: true });
  });

  it('explains the database’s refusals', async () => {
    const refusing = (error: unknown) =>
      supabaseInvitationsApi(
        client(
          async () => ({}),
          async () => ({ data: null, error }),
        ),
      );
    await expect(
      refusing({ code: '22023', hint: 'not_found' }).cancelInvitation('x'),
    ).rejects.toThrow(/no longer open/);
    await expect(refusing({ code: '42501', hint: null }).setInviteOnly(false)).rejects.toThrow(
      /administrator/,
    );
    await expect(refusing({ code: '42501', hint: 'owner' }).setInviteOnly(false)).rejects.toThrow(
      /Only the owner/,
    );
    await expect(refusing({ code: 'XX000' }).invitations()).rejects.toThrow(/Could not reach/);
    const thrown = supabaseInvitationsApi(
      client(
        async () => ({}),
        async () => {
          throw new Error('offline');
        },
      ),
    );
    await expect(thrown.signupSettings()).rejects.toThrow(/Could not reach/);
  });
});

describe('demoInvitationsApi', () => {
  const now = new Date('2026-12-17T23:00:00Z');
  const make = (owner = true) =>
    demoInvitationsApi(now, 'reader@example.com', () => ['Casey@example.com'], owner);

  it('starts with the mockups’ samples', async () => {
    const list = await make().invitations();
    expect(list.map((i) => [i.email, i.state, i.sendFailed])).toEqual([
      ['maya@example.com', 'waiting', false],
      ['sam.lee@example.com', 'waiting', true],
      ['old.friend@example.com', 'expired', false],
      ['jo@example.com', 'accepted', false],
      ['ana@example.com', 'accepted', false],
    ]);
  });

  it('invites, refuses, renews an expired invitation and fails a send for bounce@', async () => {
    const api = make();
    expect(await api.invite(' New@Example.com ')).toEqual({ email: 'new@example.com', sent: true });
    expect((await api.invitations())[0]).toMatchObject({
      email: 'new@example.com',
      state: 'waiting',
    });
    await expect(api.invite('nope')).rejects.toThrow(/full email address/);
    await expect(api.invite('casey@example.com')).rejects.toThrow(/already has an account/);
    await expect(api.invite('maya@example.com')).rejects.toThrow(/already has an invitation/);
    expect(await api.invite('old.friend@example.com')).toEqual({
      email: 'old.friend@example.com',
      sent: true,
    });
    expect((await api.invitations()).find((i) => i.email === 'old.friend@example.com')?.state).toBe(
      'waiting',
    );
    expect(await api.invite('bounce@example.com')).toEqual({
      email: 'bounce@example.com',
      sent: false,
      reason: 'unavailable',
    });
  });

  it('resends and cancels open invitations only', async () => {
    const api = make();
    const [, failed, , accepted] = await api.invitations();
    expect(await api.resendInvitation(failed!.id)).toEqual({
      email: 'sam.lee@example.com',
      sent: true,
    });
    await expect(api.resendInvitation(accepted!.id)).rejects.toThrow(/no longer open/);
    await api.cancelInvitation(failed!.id);
    expect((await api.invitations()).map((i) => i.email)).not.toContain('sam.lee@example.com');
  });

  it('lets only the owner turn invite-only off', async () => {
    const api = make();
    expect(await api.signupSettings()).toEqual({ inviteOnly: true });
    await api.setInviteOnly(false);
    expect(await api.signupSettings()).toEqual({ inviteOnly: false });
    await expect(make(false).setInviteOnly(false)).rejects.toThrow(/Only the owner/);
  });
});
