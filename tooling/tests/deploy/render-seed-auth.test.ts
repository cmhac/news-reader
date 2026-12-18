import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { auth, stripJsonc, wantedAuth } from '../../src/deploy/auth.js';
import { report, skipRender, validate } from '../../src/deploy/render.js';
import { seed } from '../../src/deploy/seed.js';
import { renderResult } from '../../src/deploy/summary.js';
import { target } from '../../src/deploy/targets.js';
import { fakeCtx, SECRETS } from './helpers.js';

const fx = (n: string) => readFileSync(join(import.meta.dirname, 'fixtures', n), 'utf8');
const t = target('dev');

describe('render', () => {
  describe("validation with Render's own validator", () => {
    const KEY = { RENDER_API_KEY: 'rnd_test_key' };
    const file = [() => ({ stdout: 'services: []\n' })];
    const owned =
      '[{"service":{"id":"srv-1","ownerId":"tea-1","repo":"https://github.com/cmhac/news-reader"}}]';
    const answers =
      (verdict: { status: number; text: string }, services = owned) =>
      (url: string) =>
        url.includes('/blueprints/validate') ? verdict : { status: 200, text: services };
    it('skips with a notice when the key is not available (a pull request from a fork)', async () => {
      const a = fakeCtx({});
      const r = await validate(a.ctx, t);
      expect(r.status).toBe('skipped');
      expect(r.reason).toContain('RENDER_API_KEY');
      expect(a.https).toEqual([]);
    });
    it("sends render.yaml from the commit to the workspace that owns this repository's services", async () => {
      const a = fakeCtx(
        KEY,
        file,
        answers({ status: 200, text: '{"valid":true,"plan":{"totalActions":3}}' }),
      );
      const r = await validate(a.ctx, t);
      expect(r.status).toBe('up to date');
      expect(r.details.join()).toContain('3');
      expect(a.calls[0]).toMatchObject({ cmd: 'git', args: ['show', 'HEAD:render.yaml'] });
      const post = a.https[1]!;
      expect(post.url).toBe('https://api.render.com/v1/blueprints/validate');
      expect(post.method).toBe('POST');
      expect(post.body).toContain('name="ownerId"\r\n\r\ntea-1\r\n');
      expect(post.body).toContain('name="file"; filename="render.yaml"');
      expect(post.body).toContain('services: []');
      expect(a.masks).toContain('rnd_test_key');
      const bare = await validate(
        fakeCtx(KEY, file, answers({ status: 200, text: '{"valid":true}' })).ctx,
        t,
      );
      expect(bare.details).toEqual(['render.yaml is valid']);
    });
    it("fails with Render's errors, with their place in the file when given", async () => {
      const text = JSON.stringify({
        valid: false,
        errors: [
          { error: 'unknown field', path: 'services[0].x', line: 3 },
          { error: 'bad plan' },
          7,
        ],
      });
      const r = await validate(fakeCtx(KEY, file, answers({ status: 200, text })).ctx, t);
      expect(r.status).toBe('failed');
      expect(r.reason).toBe('services[0].x line 3: unknown field | bad plan | (no message)');
      expect(r.fix).toMatch(/fix render.yaml/);
      const none = await validate(
        fakeCtx(KEY, file, answers({ status: 200, text: '{"valid":false}' })).ctx,
        t,
      );
      expect(none.reason).toBe('Render said the file is not valid and gave no reason');
    });
    it('fails clearly when the key may not validate, or nothing tells it the workspace', async () => {
      const denied = await validate(fakeCtx(KEY, file, answers({ status: 403, text: '' })).ctx, t);
      expect(denied.status).toBe('failed');
      expect(denied.reason).toContain('403');
      expect(denied.fix).toMatch(/RENDER_API_KEY/);
      for (const services of [
        '[]',
        '[{"service":{"repo":"https://github.com/someone/else","ownerId":"tea-9"}}]',
        '[{"id":"srv-2","repo":"https://github.com/cmhac/news-reader"}]',
      ]) {
        const r = await validate(
          fakeCtx(KEY, file, answers({ status: 200, text: '{}' }, services)).ctx,
          t,
        );
        expect(r.status).toBe('failed');
        expect(r.reason).toMatch(/no Render service of cmhac\/news-reader/);
      }
      const flat =
        '[{"id":"srv-2","ownerId":"tea-2","repo":"https://github.com/cmhac/news-reader"}]';
      const ok = fakeCtx(KEY, file, answers({ status: 200, text: '{"valid":true}' }, flat));
      expect((await validate(ok.ctx, t)).status).toBe('up to date');
      expect(ok.https[1]!.body).toContain('tea-2');
    });
    it('fails when the file cannot be read or Render cannot be reached, never printing the key', async () => {
      const unread = await validate(
        fakeCtx(KEY, [() => ({ code: 128, stderr: 'fatal: path' })]).ctx,
        t,
      );
      expect(unread.status).toBe('failed');
      expect(unread.reason).toMatch(/render.yaml could not be read/);
      const down = fakeCtx(KEY, file, () => {
        throw new Error('connect refused with rnd_test_key');
      });
      const r = await validate(down.ctx, t);
      expect(r.status).toBe('failed');
      expect(renderResult(r, down.ctx.masked)).not.toContain('rnd_test_key');
    });
  });
  it('says render was untouched when the file did not change', () => {
    expect(skipRender(t).status).toBe('skipped');
    expect(skipRender(t, 'validation').automation).toBe('Render blueprint validation');
  });
  const api =
    (over: Record<string, string> = {}) =>
    (url: string) => {
      const bodies: Record<string, string> = {
        '/srv-2/env-vars': '[{"key":"A","value":"set"}]',
        '/blueprints': fx('render-blueprints.json'),
        '/services?': fx('render-services.json'),
        '/env-vars': fx('render-envvars.json'),
        ...over,
      };
      const hit = Object.keys(bodies).find((k) => url.includes(k));
      return { status: hit ? 200 : 404, text: hit ? (bodies[hit] as string) : '' };
    };
  it('fails naming the missing key', async () => {
    const r = await report(fakeCtx({}).ctx, t);
    expect(r.reason).toBe('missing secrets: RENDER_API_KEY');
  });
  it('reports services and unset variable names, never values', async () => {
    const { ctx } = fakeCtx({ RENDER_API_KEY: 'rnd-not-real-key' }, [], api());
    const r = await report(ctx, t);
    expect(r.status).toBe('up to date');
    expect(r.details).toEqual([
      'blueprint news-reader: in_sync, auto sync on',
      'service scheduler-dev (cron_job)',
      'unset variables on scheduler-dev: SUPABASE_SECRET_KEY',
      'service enrich-dev (cron_job)',
    ]);
    expect(() => renderResult(r, ctx.masked)).not.toThrow();
  });
  it('names an unnamed blueprint with no status as unknown', async () => {
    const bp = JSON.stringify([{ repo: 'cmhac/news-reader', autoSync: true }]);
    const r = await report(
      fakeCtx({ RENDER_API_KEY: 'k1' }, [], api({ '/blueprints': bp, '/services?': '[]' })).ctx,
      t,
    );
    expect(r.details[0]).toBe('blueprint (unnamed): unknown, auto sync on');
  });
  it('marks a running sync as applied', async () => {
    const bp = JSON.stringify([
      { repo: 'https://github.com/cmhac/news-reader', status: 'syncing', autoSync: true },
    ]);
    const r = await report(
      fakeCtx({ RENDER_API_KEY: 'k1' }, [], api({ '/blueprints': bp, '/services?': '[]' })).ctx,
      t,
    );
    expect(r.status).toBe('applied');
    expect(r.details[0]).toBe('blueprint (unnamed): syncing, auto sync on');
  });
  it('fails when no blueprint is linked, auto sync is off, or the sync failed', async () => {
    const env = { RENDER_API_KEY: 'k1' };
    const none = await report(
      fakeCtx(env, [], api({ '/blueprints': '[{"blueprint":{"repo":"x/y"}},null]' })).ctx,
      t,
    );
    expect(none.reason).toMatch(/no Render blueprint is linked/);
    const mk = (extra: object) =>
      JSON.stringify([{ blueprint: { repo: 'cmhac/news-reader', status: 'in_sync', ...extra } }]);
    const off = await report(
      fakeCtx(env, [], api({ '/blueprints': mk({ autoSync: false }) })).ctx,
      t,
    );
    expect(off.reason).toMatch(/Auto Sync is off/);
    const err = await report(
      fakeCtx(env, [], api({ '/blueprints': mk({ autoSync: true, status: 'error' }) })).ctx,
      t,
    );
    expect(err.reason).toMatch(/sync failed/);
  });
  it('fails clearly when the API errors', async () => {
    const r = await report(
      fakeCtx({ RENDER_API_KEY: 'k1' }, [], () => ({ status: 401, text: '' })).ctx,
      t,
    );
    expect(r.status).toBe('failed');
    expect(r.reason).toContain('answered 401');
    const odd = await report(
      fakeCtx({ RENDER_API_KEY: 'k1' }, [], () => {
        throw 'x';
      }).ctx,
      t,
    );
    expect(odd.reason).toBe('x');
  });
});

describe('seed', () => {
  const keys = () => ({ status: 200, text: fx('seed-keys.json') });
  it('fails naming the token, writes nothing', async () => {
    const { ctx, calls } = fakeCtx({});
    expect((await seed(ctx, t)).reason).toBe('missing secrets: SUPABASE_ACCESS_TOKEN_DEV');
    expect(calls).toEqual([]);
  });
  it('stops when the seed file is invalid, before any key is fetched', async () => {
    const { ctx, https } = fakeCtx(
      SECRETS,
      [() => ({ code: 2, stderr: 'sources[3].slug duplicated' })],
      keys,
    );
    const r = await seed(ctx, t);
    expect(r.reason).toContain('duplicated');
    expect(https).toEqual([]);
  });
  it('imports after a dry run, masks the key, and lists changes', async () => {
    const { ctx, calls, masks } = fakeCtx(
      SECRETS,
      [
        (c) =>
          c.args.includes('--offline')
            ? {}
            : c.args.includes('--dry-run')
              ? { stdout: fx('seed-dry-run.txt') }
              : { stdout: 'ok' },
      ],
      keys,
    );
    const r = await seed(ctx, t);
    expect(r.status).toBe('applied');
    expect(r.details).toEqual([
      'add       source nyt',
      'add       account example.com',
      'update    source wapo',
      'added 2, updated 1, unchanged 22',
    ]);
    expect(masks).toContain('service-key-not-real-789');
    expect(calls[1]!.env?.SUPABASE_URL).toBe('https://qsbqhqliqrcvonscupyd.supabase.co');
    expect(calls[2]!.args).toEqual(['run', 'source-admin', 'seed', 'import']);
    expect(() => renderResult(r, ctx.masked)).not.toThrow();
  });
  it('is a no-op when nothing changes', async () => {
    const { ctx, calls } = fakeCtx(
      SECRETS,
      [(c) => (c.args.includes('--dry-run') ? { stdout: fx('seed-up-to-date.txt') } : {})],
      keys,
    );
    expect((await seed(ctx, t)).status).toBe('up to date');
    expect(calls).toHaveLength(2);
  });
  it('refuses unexpected output (anything that is not add, update or unchanged)', async () => {
    const { ctx, calls } = fakeCtx(
      SECRETS,
      [
        (c) =>
          c.args.includes('--dry-run')
            ? { stdout: 'delete    source old\nadded 0, updated 0, unchanged 1' }
            : {},
      ],
      keys,
    );
    const r = await seed(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toMatch(/unexpected import output/);
    expect(calls.some((c) => !c.args.includes('--dry-run') && !c.args.includes('--offline'))).toBe(
      false,
    );
  });
  it('refuses a plan whose lines and totals disagree', async () => {
    const { ctx } = fakeCtx(
      SECRETS,
      [
        (c) =>
          c.args.includes('--dry-run')
            ? { stdout: 'add       source a\nadded 3, updated 0, unchanged 0' }
            : {},
      ],
      keys,
    );
    expect((await seed(ctx, t)).reason).toMatch(/did not add up/);
    const none = fakeCtx(
      SECRETS,
      [(c) => (c.args.includes('--dry-run') ? { stdout: '' } : {})],
      keys,
    );
    expect((await seed(none.ctx, t)).reason).toMatch(/did not add up/);
  });
  it('fails on a dry-run error and on a failing real import', async () => {
    const dry = fakeCtx(
      SECRETS,
      [
        (c) =>
          c.args.includes('--dry-run')
            ? { code: 1, stderr: 'relation "sources" does not exist' }
            : {},
      ],
      keys,
    );
    expect((await seed(dry.ctx, t)).fix).toMatch(/migrations ran/);
    const real = fakeCtx(
      SECRETS,
      [
        (c) =>
          c.args.includes('--dry-run')
            ? { stdout: fx('seed-dry-run.txt') }
            : c.args.includes('--offline')
              ? {}
              : { code: 1, stderr: 'boom' },
      ],
      keys,
    );
    const r = await seed(real.ctx, t);
    expect(r.reason).toBe('boom');
    expect(r.details).toHaveLength(3);
  });
  it('fails when the project keys cannot be read', async () => {
    const bad = await seed(fakeCtx(SECRETS, [], () => ({ status: 403, text: '' })).ctx, t);
    expect(bad.reason).toContain('answered 403');
    const empty = await seed(
      fakeCtx(SECRETS, [], () => ({ status: 200, text: '[{"name":"anon","api_key":"a"}]' })).ctx,
      t,
    );
    expect(empty.reason).toMatch(/no service or secret key/);
    const secretType = fakeCtx(
      SECRETS,
      [(c) => (c.args.includes('--dry-run') ? { stdout: fx('seed-up-to-date.txt') } : {})],
      () => ({ status: 200, text: '[{"type":"secret","api_key":"sb-secret-not-real-key-1"}]' }),
    );
    expect((await seed(secretType.ctx, t)).status).toBe('up to date');
    const odd = await seed(
      fakeCtx(SECRETS, [], () => {
        throw 7;
      }).ctx,
      t,
    );
    expect(odd.reason).toBe('7');
  });
});

describe('auth', () => {
  const ENV: Record<string, string> = {
    ...SECRETS,
    ...Object.fromEntries([
      ['GOOGLE_OAUTH_CLIENT_ID_DEV', 'gid-not-real-111'],
      ['GOOGLE_OAUTH_CLIENT_SECRET_DEV', 'gsecret-not-real-222'],
    ]),
  };
  const dir = mkdtempSync(join(tmpdir(), 'auth-'));
  const cfg = join(dir, 'config.jsonc');
  writeFileSync(cfg, fx('config-dev.jsonc'));
  const current =
    (text = fx('auth-current.json')) =>
    (url: string, init?: { method?: string }) =>
      init?.method === 'PATCH' ? { status: 200, text: '{}' } : { status: 200, text };

  it('strips comments and trailing commas but keeps strings', () => {
    expect(
      JSON.parse(stripJsonc('{"a": "x // not a comment", /* c */ "b": [1,], // t\n}')),
    ).toEqual({ a: 'x // not a comment', b: [1] });
    expect(JSON.parse(stripJsonc('{"q": "a\\"//b"}'))).toEqual({ q: 'a"//b' });
  });
  it('maps only declared keys and resolves env references', () => {
    const { ctx } = fakeCtx(ENV);
    const w = wantedAuth(ctx, t, fx('config-dev.jsonc'));
    expect(Object.keys(w.plain).sort()).toEqual([
      'external_google_client_id',
      'external_google_enabled',
      'security_manual_linking_enabled',
      'site_url',
      'uri_allow_list',
    ]);
    expect(w.plain.uri_allow_list).toBe(
      'https://dev.example.test/sign-in,http://localhost:5173/sign-in',
    );
    expect(w.secret).toEqual({ external_google_secret: 'gsecret-not-real-222' });
    expect(wantedAuth(ctx, t, '{}')).toEqual({ plain: {}, secret: {}, missing: [] });
    expect(
      wantedAuth(ctx, t, '{"remotes":{"dev":{"auth":{"external":{"google":{"client_id":7}}}}}}')
        .plain,
    ).toEqual({});
  });
  it('keeps a literal client id and reports a missing env reference by name', () => {
    const { ctx } = fakeCtx({});
    const cfgText =
      '{"remotes":{"dev":{"auth":{"external":{"google":{"client_id":"literal-id","secret":"env(NOPE_SECRET)"}}}}}}';
    const w = wantedAuth(ctx, t, cfgText);
    expect(w.plain.external_google_client_id).toBe('literal-id');
    expect(w.missing).toEqual(['NOPE_SECRET']);
  });
  it('reads the committed dev block: only the managed keys, no secret values in the file', () => {
    const real = readFileSync(join(import.meta.dirname, '../../../supabase/config.jsonc'), 'utf8');
    const { ctx } = fakeCtx(ENV);
    const w = wantedAuth(ctx, t, real, join(import.meta.dirname, '../../..'));
    expect(w.missing).toEqual([]);
    expect(w.plain.site_url).toBe('https://news-reader-dev.vercel.app');
    expect(w.plain.uri_allow_list).toContain('https://news-reader-dev.vercel.app/sign-in');
    expect(w.plain.external_google_enabled).toBe(true);
    expect(real).not.toContain('gid-not-real-111');
    expect(real).toMatch(/env\(GOOGLE_OAUTH_CLIENT_SECRET_DEV\)/);
  });
  it('maps the email code length and templates, read from files beside supabase/ (spec 053)', () => {
    const root = mkdtempSync(join(tmpdir(), 'auth-tpl-'));
    mkdirSync(join(root, 'supabase/templates'), { recursive: true });
    writeFileSync(join(root, 'supabase/templates/magic_link.html'), '<p>{{ .Token }}</p>');
    const text = JSON.stringify({
      remotes: {
        dev: {
          auth: {
            email: {
              otp_length: 6,
              template: {
                magic_link: {
                  subject: 'Your sign-in link',
                  content_path: './supabase/templates/magic_link.html',
                },
                confirmation: { subject: 'Confirm' },
                invite: { subject: 'not managed' },
              },
            },
          },
        },
      },
    });
    const { ctx } = fakeCtx(ENV);
    expect(wantedAuth(ctx, t, text, root).plain).toEqual({
      mailer_otp_length: 6,
      mailer_subjects_magic_link: 'Your sign-in link',
      mailer_templates_magic_link_content: '<p>{{ .Token }}</p>',
      mailer_subjects_confirmation: 'Confirm',
    });
    expect(
      wantedAuth(ctx, t, '{"remotes":{"dev":{"auth":{"email":{"otp_length":"6"}}}}}').plain,
    ).toEqual({});
    const missing = text.replace('magic_link.html', 'gone.html');
    expect(() => wantedAuth(ctx, t, missing, root)).toThrow(
      'template ./supabase/templates/gone.html for magic_link is missing',
    );
  });
  it('maps the before-user-created hook (spec 096) and the committed dev block turns it on', () => {
    const { ctx } = fakeCtx(ENV);
    const text = JSON.stringify({
      remotes: {
        dev: {
          auth: {
            hook: {
              before_user_created: { enabled: true, uri: 'pg-functions://postgres/public/h' },
              custom_access_token: { enabled: true, uri: 'not managed' },
            },
          },
        },
      },
    });
    expect(wantedAuth(ctx, t, text).plain).toEqual({
      hook_before_user_created_enabled: true,
      hook_before_user_created_uri: 'pg-functions://postgres/public/h',
    });
    expect(
      wantedAuth(
        ctx,
        t,
        '{"remotes":{"dev":{"auth":{"hook":{"before_user_created":{"enabled":"yes","uri":3}}}}}}',
      ).plain,
    ).toEqual({});
    const real = readFileSync(join(import.meta.dirname, '../../../supabase/config.jsonc'), 'utf8');
    const w = wantedAuth(ctx, t, real, join(import.meta.dirname, '../../..'));
    expect(w.plain.hook_before_user_created_enabled).toBe(true);
    expect(w.plain.hook_before_user_created_uri).toBe(
      'pg-functions://postgres/public/hook_before_user_created',
    );
  });
  it('the committed templates carry the link and the code', () => {
    const real = readFileSync(join(import.meta.dirname, '../../../supabase/config.jsonc'), 'utf8');
    const root = join(import.meta.dirname, '../../..');
    const w = wantedAuth(fakeCtx(ENV).ctx, t, real, root);
    expect(w.plain.mailer_otp_length).toBe(6);
    for (const name of ['magic_link', 'confirmation']) {
      const html = String(w.plain[`mailer_templates_${name}_content`]);
      expect(html).toContain('{{ .ConfirmationURL }}');
      expect(html).toContain('{{ .Token }}');
    }
  });
  it('says a template changed without printing it', async () => {
    const root = mkdtempSync(join(tmpdir(), 'auth-quiet-'));
    mkdirSync(join(root, 'supabase/templates'), { recursive: true });
    writeFileSync(join(root, 'supabase/templates/m.html'), 'new body');
    writeFileSync(
      join(root, 'supabase/config.jsonc'),
      JSON.stringify({
        remotes: {
          dev: {
            auth: {
              email: {
                otp_length: 6,
                template: { magic_link: { content_path: './supabase/templates/m.html' } },
              },
            },
          },
        },
      }),
    );
    const now = JSON.stringify({
      mailer_otp_length: 8,
      mailer_templates_magic_link_content: 'old',
    });
    const { ctx } = fakeCtx(ENV, [], current(now));
    const r = await auth(ctx, t, join(root, 'supabase/config.jsonc'));
    expect(r.status).toBe('applied');
    expect(r.details).toEqual([
      'mailer_otp_length: 8 -> 6',
      'mailer_templates_magic_link_content changed',
    ]);
  });
  it('sends a PATCH with only the declared keys and never prints secrets', async () => {
    const { ctx, https } = fakeCtx(ENV, [], current());
    const r = await auth(ctx, t, cfg);
    expect(r.status).toBe('applied');
    const patch = JSON.parse(https[1]!.body ?? '{}') as Record<string, unknown>;
    expect(Object.keys(patch).sort()).toEqual([
      'external_google_client_id',
      'external_google_enabled',
      'external_google_secret',
      'security_manual_linking_enabled',
      'site_url',
      'uri_allow_list',
    ]);
    expect(patch).not.toHaveProperty('jwt_exp');
    expect(https[1]!.method).toBe('PATCH');
    expect(r.details.join('\n')).toContain(
      'site_url: http://localhost:3000 -> https://dev.example.test',
    );
    expect(() => renderResult(r, ctx.masked)).not.toThrow();
  });
  it('re-sends only the write-only secret when everything else matches', async () => {
    const matching = JSON.stringify({
      site_url: 'https://dev.example.test',
      uri_allow_list: 'https://dev.example.test/sign-in,http://localhost:5173/sign-in',
      security_manual_linking_enabled: true,
      external_google_enabled: true,
      external_google_client_id: 'gid-not-real-111',
      external_google_secret: null,
    });
    const { ctx, https } = fakeCtx(ENV, [], current(matching));
    const r = await auth(ctx, t, cfg);
    expect(Object.keys(JSON.parse(https[1]!.body ?? '{}'))).toEqual(['external_google_secret']);
    expect(r.details).toHaveLength(1);
  });
  it('reports up to date when nothing is declared to differ', async () => {
    const only = join(dir, 'only.jsonc');
    writeFileSync(
      only,
      '{"remotes":{"dev":{"auth":{"site_url":"http://localhost:3000","additional_redirect_urls":[]}}}}',
    );
    const { ctx, https } = fakeCtx(ENV, [], current());
    expect((await auth(ctx, t, only)).status).toBe('up to date');
    expect(https).toHaveLength(1);
  });
  it('fails naming missing secrets and never calls the API', async () => {
    expect((await auth(fakeCtx({}).ctx, t, cfg)).reason).toBe(
      'missing secrets: SUPABASE_ACCESS_TOKEN_DEV',
    );
    const { ctx, https } = fakeCtx(SECRETS);
    const r = await auth(ctx, t, cfg);
    expect(r.reason).toBe(
      'missing secrets: GOOGLE_OAUTH_CLIENT_ID_DEV, GOOGLE_OAUTH_CLIENT_SECRET_DEV',
    );
    expect(https).toEqual([]);
  });
  it('fails on an unreadable config and on API errors', async () => {
    expect((await auth(fakeCtx(ENV).ctx, t, join(dir, 'missing.jsonc'))).reason).toMatch(
      /cannot read/,
    );
    const bad = join(dir, 'bad.jsonc');
    writeFileSync(bad, '{nope');
    expect((await auth(fakeCtx(ENV).ctx, t, bad)).status).toBe('failed');
    expect(
      (await auth(fakeCtx(ENV, [], () => ({ status: 401, text: '' })).ctx, t, cfg)).reason,
    ).toContain('answered 401');
    const patchFails = fakeCtx(ENV, [], (_u, init) =>
      init?.method === 'PATCH'
        ? { status: 400, text: '' }
        : { status: 200, text: fx('auth-current.json') },
    );
    expect((await auth(patchFails.ctx, t, cfg)).reason).toContain('answered 400');
    const notError = await auth(
      fakeCtx(ENV, [], () => {
        throw 'plain';
      }).ctx,
      t,
      cfg,
    );
    expect(notError.reason).toBe('plain');
    const notErrorRead = await auth(fakeCtx(ENV).ctx, t, (() => {
      throw 'never';
    }) as unknown as string);
    expect(notErrorRead.status).toBe('failed');
  });
});
