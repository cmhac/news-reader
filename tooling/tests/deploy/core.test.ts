import { describe, expect, it } from 'vitest';
import { AUTOMATIONS, changeSet, filesBetween } from '../../src/deploy/changes.js';
import { errText, mask, redact, tail } from '../../src/deploy/runner.js';
import {
  applied,
  failed,
  previewed,
  renderResult,
  skipped,
  upToDate,
} from '../../src/deploy/summary.js';
import { missingSecrets, target } from '../../src/deploy/targets.js';
import { fakeCtx } from './helpers.js';

describe('runner helpers', () => {
  it('masks a value once and redacts it everywhere', () => {
    const { ctx, masks } = fakeCtx({});
    mask(ctx, 'hunter2hunter2');
    mask(ctx, 'hunter2hunter2');
    mask(ctx, undefined);
    mask(ctx, '');
    expect(masks).toEqual(['hunter2hunter2']);
    expect(redact('pw=hunter2hunter2 ok', ctx.masked)).toBe('pw=*** ok');
  });
  it('tails redacted output', () => {
    const { ctx } = fakeCtx({});
    mask(ctx, 'sekrit-value');
    const out = tail(ctx, { code: 1, stdout: 'a\n\nb sekrit-value\nc', stderr: 'd' }, 2);
    expect(out).toBe('c | d');
    expect(tail(ctx, { code: 1, stdout: 'sekrit-value', stderr: '' })).toBe('***');
  });
});

describe('errText', () => {
  it('reads an Error message or stringifies anything else', () => {
    expect(errText(new Error('boom'))).toBe('boom');
    expect(errText('plain')).toBe('plain');
  });
});

describe('summary', () => {
  it('renders each status in the contract shape', () => {
    expect(renderResult(applied('Migrations', 'dev', ['applied a.sql']), [])).toBe(
      '### Migrations (dev): applied\n- applied a.sql\n',
    );
    expect(renderResult(upToDate('Seed', 'dev'), [])).toBe('### Seed (dev): up to date\n');
    expect(renderResult(skipped('Render', 'dev', 'no change'), [])).toContain(
      '- Reason: no change',
    );
    expect(renderResult(previewed('P', 'dev', ['x']), [])).toContain('preview');
    const f = renderResult(failed('M', 'dev', 'boom', 'do this', ['d']), []);
    expect(f).toContain('- Reason: boom');
    expect(f).toContain('- Fix: do this');
  });
  it('omits the fix for non-failures and refuses to print a masked value', () => {
    expect(
      renderResult(
        { automation: 'a', target: 'dev', status: 'applied', details: [], fix: 'nope' },
        [],
      ),
    ).not.toContain('Fix');
    expect(() => renderResult(applied('a', 'dev', ['token abc12345']), ['abc12345'])).toThrow(
      /masked value/,
    );
    expect(renderResult(applied('a', 'dev', ['fine']), [''])).toContain('fine');
  });
});

describe('targets', () => {
  it('knows dev and refuses prod', () => {
    expect(target('dev').projectRef).toBe('qsbqhqliqrcvonscupyd');
    expect(() => target('prod')).toThrow(/only deploys dev/);
  });
  it('lists missing or empty secrets', () => {
    expect(missingSecrets({ A: 'x', B: '' }, ['A', 'B', 'C'])).toEqual(['B', 'C']);
  });
});

describe('change set', () => {
  it('maps paths to automations', () => {
    expect(changeSet(['supabase/migrations/1_a.sql'])).toEqual({
      migrations: true,
      render: false,
      seed: false,
      auth: false,
      functions: false,
    });
    expect(
      changeSet([
        'render.yaml',
        'services/source-admin/seed/sources.yaml',
        'supabase/config.jsonc',
      ]),
    ).toEqual({
      migrations: false,
      render: true,
      seed: true,
      auth: true,
      functions: false,
    });
    expect(changeSet(['README.md'])).toEqual({
      migrations: false,
      render: false,
      seed: false,
      auth: false,
      functions: false,
    });
    // Spec 089: a function or the package it bundles (not its tests) redeploys the functions.
    expect(changeSet(['supabase/functions/gmail-approval/index.ts']).functions).toBe(true);
    expect(changeSet(['packages/gmail-edge/src/token.ts']).functions).toBe(true);
    expect(changeSet(['packages/gmail-edge/tests/token.test.ts']).functions).toBe(false);
    expect(changeSet(['packages/invite-edge/src/email.ts']).functions).toBe(true);
    expect(changeSet(['packages/invite-edge/tests/email.test.ts']).functions).toBe(false);
  });
  it('forces everything for a manual start', () => {
    const all = changeSet([], true);
    expect(AUTOMATIONS.every((a) => all[a])).toBe(true);
  });
  it('reads changed files between commits, or null when unknowable', () => {
    const ok = () => ({ code: 0, stdout: 'a\nb\n' });
    expect(filesBetween(ok, 'abc', 'def')).toEqual(['a', 'b']);
    expect(filesBetween(ok, '', 'def')).toBeNull();
    expect(filesBetween(ok, '0000000000', 'def')).toBeNull();
    expect(filesBetween(() => ({ code: 128, stdout: '' }), 'abc', 'def')).toBeNull();
  });
});
