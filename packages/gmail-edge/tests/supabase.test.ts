import { describe, expect, it } from 'vitest';
import { serviceHeaders, sessionOwner, shortId } from '../src/supabase.ts';
import { fakeDeps, json, OWNER } from './fakeServer.ts';

describe('serviceHeaders', () => {
  it('sends a new secret key as apikey only', () => {
    expect(serviceHeaders('sb_secret_x')).toEqual({ apikey: 'sb_secret_x' });
  });
  it('also sends a legacy service-role key as bearer', () => {
    expect(serviceHeaders('eyJ.legacy')).toEqual({
      apikey: 'eyJ.legacy',
      Authorization: 'Bearer eyJ.legacy',
    });
  });
});

describe('sessionOwner', () => {
  it('returns the reader id from their own session', async () => {
    const deps = fakeDeps({});
    expect(await sessionOwner('Bearer reader-jwt', deps)).toEqual({ owner: OWNER });
    const init = deps.fetch.mock.calls[0]?.[1] as RequestInit;
    expect(init.headers).toEqual({ apikey: 'sb_secret_test', Authorization: 'Bearer reader-jwt' });
  });

  it.each([null, '', 'Basic abc', 'Bearer '])(
    'treats %j as signed out without a call',
    async (header) => {
      const deps = fakeDeps({});
      expect(await sessionOwner(header, deps)).toBe('signed-out');
      expect(deps.fetch).not.toHaveBeenCalled();
    },
  );

  it.each([
    [json(401, {}), 'signed-out'],
    [json(403, {}), 'signed-out'],
    [json(200, {}), 'signed-out'],
    [json(200, { id: '' }), 'signed-out'],
    [json(500, {}), 'unavailable'],
  ])('maps an auth answer to %#', async (user, expected) => {
    expect(await sessionOwner('Bearer x', fakeDeps({ user }))).toBe(expected);
  });

  it('is unavailable when auth cannot be reached', async () => {
    const user = () => {
      throw new Error('down');
    };
    expect(await sessionOwner('Bearer x', fakeDeps({ user }))).toBe('unavailable');
  });
});

describe('shortId', () => {
  it('keeps only the first 8 characters', () => {
    expect(shortId(OWNER)).toBe('11111111');
  });
});
