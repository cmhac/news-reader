import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parse, stringify } from 'yaml';
import {
  checkAll,
  checkDevWorkflow,
  checkPreviewWorkflow,
  checkWorkflowSecrets,
  checkDocs,
  checkReleaseWorkflow,
  checkRender,
  checkVercel,
  checkVercelDev,
  checkWorkflowCommon,
  main,
  renderTables,
  TABLE_END,
  TABLE_START,
  writeDocs,
} from '../../src/deploy/deploy-config.js';
import { loadRequiredEnv, type RequiredVar } from '../../src/deploy/required-env.js';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (p: string): string => readFileSync(join(REPO, p), 'utf8');
const DEV = read('.github/workflows/deploy-dev.yml');
const RELEASE = read('.github/workflows/release.yml');
const RENDER = read('render.yaml');
const SCHEMA = JSON.parse(read('tooling/tests/fixtures/render.schema.json')) as object;

const v = (over: Partial<RequiredVar>): RequiredVar => ({
  name: 'A',
  kind: 'config',
  consumers: ['workers'],
  store: 'render-group',
  environments: ['dev', 'prod'],
  phase: 1,
  example_in: [],
  where: 'Render | group',
  failure_if_missing: 'It breaks.',
  ...over,
});

/** yaml's parse() returns any; the tests poke at arbitrary workflow paths. */
type Loose = ReturnType<typeof parse>;

/** Edit a parsed workflow and serialise it again. */
function edit(text: string, fn: (doc: Loose) => void): string {
  const doc = parse(text);
  fn(doc);
  return stringify(doc);
}

describe('the real repo', () => {
  it('passes every deploy check', () => {
    expect(checkAll(REPO)).toEqual([]);
  });
  it('keeps .env.example files out of .gitignore but ignores real env files', () => {
    const ignored = (p: string) =>
      execFileSync('git', ['check-ignore', '--quiet', p], { cwd: REPO, stdio: 'ignore' });
    expect(() => ignored('apps/client/.env')).not.toThrow();
    expect(() => ignored('services/.env.local')).not.toThrow();
    expect(() => ignored('supabase/.temp/start-secrets/x/env/docker.env')).not.toThrow();
    expect(() => ignored('supabase/.branches/_current_branch')).not.toThrow();
    expect(() => ignored('services/.env.example')).toThrow();
    expect(() => ignored('deploy/env/client.env.example')).toThrow();
  });
  it('holds timestamped migrations and a seed that changes data only', () => {
    const files = readdirSync(join(REPO, 'supabase/migrations'));
    expect(files).toContain('.gitkeep');
    for (const f of files.filter((n) => n !== '.gitkeep')) {
      expect(f).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/);
    }
    expect(read('supabase/seed/seed.sql')).not.toMatch(/^\s*(create|alter|drop)\b/im);
    const config = read('supabase/config.jsonc');
    expect(config).toMatch(/"project_id": "news-reader"/);
    expect(config).toMatch(/"sql_paths": \["\.\/seed\/\*\.sql"\]/);
  });
});

describe('manual-setup tables', () => {
  const vars = [v({ name: 'B', phase: 4 }), v({ name: 'A', phase: 1 }), v({ name: 'C', phase: 1 })];
  it('renders one table per phase in order, escaping pipes', () => {
    const t = renderTables(vars);
    expect(t.startsWith(TABLE_START)).toBe(true);
    expect(t.endsWith(TABLE_END)).toBe(true);
    expect(t.indexOf('### Phase 1')).toBeLessThan(t.indexOf('### Phase 4'));
    expect(t).toContain('Render \\| group');
  });
  const page = (body: string) => `intro\n${TABLE_START}\n${body}\n${TABLE_END}\noutro`;
  it('accepts a current page and writes the block into a stale one', () => {
    const fresh = writeDocs(vars, page('old'));
    expect(checkDocs(vars, fresh)).toEqual([]);
    expect(checkDocs(vars, page('old'))[0]).toMatch(/out of date/);
    expect(fresh.startsWith('intro\n')).toBe(true);
    expect(fresh.endsWith('\noutro')).toBe(true);
  });
  it('reports a missing page or markers', () => {
    expect(checkDocs(vars, null)[0]).toMatch(/missing/);
    expect(checkDocs(vars, 'no markers')[0]).toMatch(/needs the generated block/);
    expect(checkDocs(vars, `${TABLE_END}${TABLE_START}`)[0]).toMatch(/needs the generated block/);
    expect(() => writeDocs(vars, 'no markers')).toThrow(/markers/);
    expect(() => writeDocs(vars, `${TABLE_END}${TABLE_START}`)).toThrow(/markers/);
  });
});

describe('checkRender', () => {
  const secrets = ['DATABASE_URL'];
  const withService = (svc: object, envIndex = 0) =>
    edit(RENDER, (d) => {
      d.projects[0].environments[envIndex].services = [svc];
    });
  it('accepts the skeleton and a well-formed service block', () => {
    expect(checkRender(RENDER, SCHEMA, secrets)).toEqual([]);
    const ok = {
      name: 'news-dev',
      type: 'worker',
      runtime: 'docker',
      envVars: [
        { key: 'DATABASE_URL', sync: false },
        { key: 'OTHER', value: 'x' },
      ],
    };
    expect(checkRender(withService(ok), SCHEMA, secrets)).toEqual([]);
  });
  it('adding a service changes no other line', () => {
    const lines = RENDER.trimEnd().split('\n');
    const at = lines.findIndex((l) => l.trim() === 'services:') + 1;
    const block = [
      '          - name: news-dev',
      '            type: worker',
      '            runtime: docker',
    ];
    const text = [...lines.slice(0, at), ...block, ...lines.slice(at)].join('\n');
    expect(checkRender(text, SCHEMA, secrets)).toEqual([]);
    expect(text.split('\n').filter((l) => !block.includes(l))).toEqual(lines);
  });
  it('rejects schema violations', () => {
    expect(checkRender('projects: 3\n', SCHEMA, secrets)[0]).toMatch(/render\.yaml/);
    expect(checkRender('{}', SCHEMA, secrets)).toEqual([]);
    const bad = edit(RENDER, (d) => {
      delete d.projects[0].name;
    });
    expect(checkRender(bad, SCHEMA, secrets).join()).toMatch(/name/);
    expect(checkRender('[]', SCHEMA, secrets)[0]).toMatch(/render\.yaml \//);
  });
  it('rejects services outside an environment', () => {
    const text = edit(RENDER, (d) => {
      d.services = [{ type: 'worker', name: 'x-dev', runtime: 'docker' }];
    });
    expect(checkRender(text, SCHEMA, secrets).join()).toMatch(/inside an environment/);
  });
  it('rejects an environment name other than dev or prod', () => {
    const text = edit(RENDER, (d) => {
      d.projects[0].environments[0].name = 'staging';
    });
    expect(checkRender(text, SCHEMA, secrets).join()).toMatch(/must be dev or prod/);
  });
  it('rejects a service name without the environment suffix', () => {
    const wrong = { name: 'news', type: 'worker', runtime: 'docker' };
    expect(checkRender(withService(wrong), SCHEMA, secrets).join()).toMatch(/must end with -dev/);
    const prodNamedDev = { name: 'news-dev', type: 'worker', runtime: 'docker' };
    expect(checkRender(withService(prodNamedDev, 1), SCHEMA, secrets).join()).toMatch(/-prod/);
  });
  it('rejects a secret with a value or without sync: false, and secrets in groups', () => {
    const base = { name: 'news-dev', type: 'worker', runtime: 'docker' };
    const withValue = { ...base, envVars: [{ key: 'DATABASE_URL', value: 'x' }] };
    const noSync = { ...base, envVars: [{ key: 'DATABASE_URL' }] };
    expect(checkRender(withService(withValue), SCHEMA, secrets).join()).toMatch(/sync: false/);
    expect(checkRender(withService(noSync), SCHEMA, secrets).join()).toMatch(/sync: false/);
    const group = edit(RENDER, (d) => {
      d.projects[0].environments[0].envVarGroups[0].envVars = [{ key: 'DATABASE_URL', value: '' }];
    });
    expect(checkRender(group, SCHEMA, secrets).join()).toMatch(/environment group/);
    const configInGroup = edit(RENDER, (d) => {
      d.projects[0].environments[0].envVarGroups[0].envVars = [
        { key: 'POLLER_CONTACT', value: 'x' },
      ];
    });
    expect(checkRender(configInGroup, SCHEMA, secrets)).toEqual([]);
  });
});

describe('checkVercelDev (spec 046: no preview deployments)', () => {
  const dev = read('deploy/vercel-dev.project.json');
  const good = JSON.parse(dev) as Record<string, unknown>;
  const withField = (key: string, value: unknown) => JSON.stringify({ ...good, [key]: value });
  it('accepts the real record', () => {
    expect(checkVercelDev(dev)).toEqual([]);
  });
  it('requires the record', () => {
    expect(checkVercelDev(null)).toEqual(['deploy/vercel-dev.project.json is missing']);
  });
  it('rejects previews turned on or not recorded', () => {
    for (const value of [false, undefined, 'true'])
      expect(checkVercelDev(withField('previewDeploymentsDisabled', value)).join()).toMatch(
        /previewDeploymentsDisabled must be true/,
      );
  });
  it('rejects a production branch other than main', () => {
    expect(checkVercelDev(withField('productionBranch', 'dev')).join()).toMatch(
      /productionBranch must be main/,
    );
  });
  it('rejects a wrong root directory and a missing Git repository', () => {
    expect(checkVercelDev(withField('rootDirectory', 'apps')).join()).toMatch(
      /rootDirectory must be apps\/client/,
    );
    for (const value of [null, ''])
      expect(checkVercelDev(withField('gitRepository', value)).join()).toMatch(
        /gitRepository must name the connected repository/,
      );
  });
  it('requires the note to explain previews', () => {
    expect(checkVercelDev(withField('note', 'dev project')).join()).toMatch(
      /note must say preview deployments are off/,
    );
  });
});

describe('checkVercel', () => {
  const prod = read('deploy/vercel-prod.project.json');
  const client = read('apps/client/vercel.json');
  it('accepts the real files', () => {
    expect(checkVercel(client, prod)).toEqual([]);
  });
  it('rejects anything that would stop dev deploys', () => {
    for (const bad of [
      { git: { deploymentEnabled: false } },
      { git: { deploymentEnabled: { main: false } } },
      { github: { enabled: false } },
    ]) {
      expect(checkVercel(JSON.stringify(bad), prod).join()).toMatch(/stop news-reader-dev/);
    }
    expect(
      checkVercel(JSON.stringify({ git: { deploymentEnabled: { main: true } } }), prod),
    ).toEqual([]);
  });
  it('checks the prod settings file', () => {
    expect(checkVercel(client, null)).toEqual(['deploy/vercel-prod.project.json is missing']);
    const bad = JSON.stringify({ rootDirectory: 'x', gitRepository: 'a/b', note: 'later' });
    const problems = checkVercel(client, bad).join('\n');
    expect(problems).toMatch(/rootDirectory/);
    expect(problems).toMatch(/gitRepository/);
    expect(problems).toMatch(/phase 4/);
  });
});

describe('workflow rules', () => {
  const PREVIEW = read('.github/workflows/migration-preview.yml');
  it('migration-preview.yml only previews', () => {
    expect(checkPreviewWorkflow(PREVIEW)).toEqual([]);
    expect(
      checkPreviewWorkflow(PREVIEW.replace('pull_request:', 'pull_request_target:')).join(),
    ).toMatch(/never pull_request_target/);
    expect(
      checkPreviewWorkflow(`${PREVIEW}\n      - run: supabase db push --yes\n`).join(),
    ).toMatch(/never apply/);
    expect(
      checkPreviewWorkflow(PREVIEW.replace('contents: read', 'contents: write')).join(),
    ).toMatch(/write/);
  });
  it('accept the real workflows', () => {
    expect(checkDevWorkflow(DEV)).toEqual([]);
    expect(checkReleaseWorkflow(RELEASE)).toEqual([]);
  });

  describe('common rules', () => {
    const run = (fn: (d: Loose) => void) => {
      const text = edit(DEV, fn);
      return checkWorkflowCommon('w.yml', text, parse(text)).join('\n');
    };
    it('needs permissions and refuses write access', () => {
      expect(run((d) => delete d.permissions)).toMatch(/top-level permissions/);
      expect(run((d) => (d.permissions = { contents: 'write' }))).toMatch(/write permissions/);
      expect(run((d) => (d.permissions = 'write-all'))).toMatch(/write permissions/);
      expect(run((d) => (d.jobs.migrate.permissions = { contents: 'write' }))).toMatch(
        /job migrate must not grant write/,
      );
    });
    it('keeps secrets in step env only', () => {
      expect(run((d) => (d.jobs.migrate.env = { X: '${{ secrets.X }}' }))).toMatch(/job level/);
      expect(run((d) => (d.env = { X: '${{ secrets.X }}' }))).toMatch(/workflow level/);
      expect(run((d) => (d.jobs.migrate.steps[3].run = 'echo ${{ secrets.X }}'))).toMatch(/in run/);
      expect(run((d) => (d.jobs.migrate.steps[2].with.x = '${{ secrets.X }}'))).toMatch(/in with/);
    });
    it('requires pinned actions', () => {
      expect(run((d) => (d.jobs.migrate.steps[0].uses = 'actions/checkout@main'))).toMatch(
        /pinned/,
      );
      expect(
        run((d) => (d.jobs.migrate.steps[0].uses = `actions/checkout@${'a'.repeat(40)}`)),
      ).toBe('');
    });
    it('refuses to print secrets or the environment', () => {
      const withRun = (script: string) =>
        run((d) => {
          const step = d.jobs.migrate.steps[3];
          step.run = script;
        });
      expect(withRun('echo "$SUPABASE_ACCESS_TOKEN_DEV"')).toMatch(
        /prints SUPABASE_ACCESS_TOKEN_DEV/,
      );
      expect(withRun('printf %s ${SUPABASE_ACCESS_TOKEN_DEV}')).toMatch(/prints/);
      expect(withRun('set -x\ntrue')).toMatch(/print the environment/);
      expect(withRun('printenv')).toMatch(/print the environment/);
      expect(withRun('a\nenv\nb')).toMatch(/print the environment/);
      expect(withRun('curl -v https://x')).toMatch(/print the environment/);
      expect(withRun('echo hello')).toBe('');
    });
    it('refuses merge, approve and protection calls', () => {
      for (const cmd of [
        'gh pr merge 1',
        'gh pr review 1',
        'gh api x/merge',
        'gh api repos/x/branches/main/protection',
        'gh api repos/x/actions/secrets',
        'gh pr x --auto',
      ]) {
        expect(run((d) => (d.jobs.migrate.steps[3].run = cmd))).toMatch(/must not merge/);
      }
    });
    it('copes with a workflow that has no jobs or steps', () => {
      expect(checkWorkflowCommon('w.yml', 'x', { permissions: {} })).toEqual([]);
      expect(checkWorkflowCommon('w.yml', 'x', { permissions: {}, jobs: { a: {} } })).toEqual([]);
    });
  });

  describe('deploy-dev.yml', () => {
    const run = (fn: (d: Loose) => void) => checkDevWorkflow(edit(DEV, fn)).join('\n');
    it('runs on pushes to main only', () => {
      expect(run((d) => (d.on.push.branches = ['main', 'x']))).toMatch(/main only/);
      expect(run((d) => (d.on.push.tags = ['v*']))).toMatch(/main only/);
      expect(run((d) => (d.on.pull_request = {}))).toMatch(/only push and workflow_dispatch/);
      expect(run((d) => delete d.on.workflow_dispatch)).toBe('');
    });
    it('serialises runs', () => {
      expect(run((d) => delete d.concurrency)).toMatch(/concurrency/);
      expect(run((d) => (d.concurrency['cancel-in-progress'] = true))).toMatch(/concurrency/);
      expect(run((d) => (d.concurrency = { 'cancel-in-progress': false }))).toMatch(/concurrency/);
    });
    it("allows this repo's own composite actions but not other local paths", () => {
      expect(checkDevWorkflow(DEV).join()).not.toMatch(/must be pinned/);
      const bad = edit(DEV, (d) => (d.jobs.changes.steps[1].uses = './somewhere/else'));
      expect(checkDevWorkflow(bad).join()).toMatch(/must be pinned/);
    });
    it('lets the dev workflow use the Render API key but not prod hooks', () => {
      expect(checkDevWorkflow(`${DEV}\n# RENDER_API_KEY\n`).join()).not.toMatch(/prod secret/);
    });
    it('requires every workflow secret to be declared as a github-actions secret', () => {
      const vars = loadRequiredEnv(REPO).filter((v) => v.name !== 'RENDER_API_KEY');
      expect(checkWorkflowSecrets('deploy-dev.yml', DEV, vars).join()).toMatch(
        /RENDER_API_KEY is not declared/,
      );
      expect(checkWorkflowSecrets('deploy-dev.yml', DEV, loadRequiredEnv(REPO))).toEqual([]);
      expect(checkWorkflowSecrets('x.yml', '${{ secrets.GITHUB_TOKEN }}', [])).toEqual([]);
    });
    it('never touches prod secrets', () => {
      for (const name of [
        'SUPABASE_DB_PASSWORD_PROD',
        'VERCEL_TOKEN',
        'RENDER_DEPLOY_HOOKS_PROD',
      ]) {
        expect(checkDevWorkflow(`${DEV}\n# ${name}\n`).join()).toMatch(/prod secret/);
      }
    });
  });

  describe('release.yml', () => {
    const run = (fn: (d: Loose) => void) => checkReleaseWorkflow(edit(RELEASE, fn)).join('\n');
    it('runs on full-release v* tags only', () => {
      expect(run((d) => (d.on.push.tags = ['*']))).toMatch(/v\* tags only/);
      expect(run((d) => (d.on.push.tags = ['v*']))).toMatch(/!v\*-\*/);
      expect(run((d) => (d.on.push.branches = ['main']))).toMatch(/v\* tags only/);
      expect(run((d) => (d.on.workflow_dispatch = {}))).toMatch(/only a tag push/);
    });
    it('keeps the order and the gating of the prod steps', () => {
      expect(run((d) => delete d.jobs.preflight)).toMatch(/needs a preflight job/);
      expect(run((d) => delete d.jobs['migrate-prod'])).toMatch(/needs a migrate-prod job/);
      expect(run((d) => (d.jobs['render-hooks'].needs = ['preflight']))).toMatch(
        /render-hooks must need preflight and migrate-prod/,
      );
      expect(run((d) => (d.jobs['web-prod'].needs = 'preflight'))).toMatch(/web-prod must need/);
      expect(run((d) => (d.jobs['web-prod'].if = 'always()'))).toMatch(/web=true/);
      expect(run((d) => delete d.jobs['migrate-prod'].if)).toMatch(/migrate=true/);
    });
  });
});

describe('checkAll on a broken repo and main', () => {
  afterEach(() => vi.restoreAllMocks());
  const copy = () => {
    const root = mkdtempSync(join(tmpdir(), 'dc-'));
    for (const p of [
      'deploy',
      'docs/setup',
      'deploy/env/client.env.example',
      'apps/client/vercel.json',
      'services/.env.example',
      'render.yaml',
      '.github/workflows',
      'tooling/tests/fixtures/render.schema.json',
    ]) {
      mkdirSync(dirname(join(root, p)), { recursive: true });
      cpSync(join(REPO, p), join(root, p), { recursive: true });
    }
    return root;
  };

  it('reports every missing file', () => {
    const root = mkdtempSync(join(tmpdir(), 'empty-'));
    mkdirSync(join(root, 'deploy'));
    writeFileSync(join(root, 'deploy/required-env.yaml'), 'variables: []\n');
    const problems = checkAll(root).join('\n');
    for (const missing of [
      'manual-setup.md is missing',
      'render.yaml is missing',
      'vercel-prod.project.json is missing',
      'vercel-dev.project.json is missing',
      'deploy-dev.yml is missing',
      'release.yml is missing',
    ])
      expect(problems).toContain(missing);
  });
  it('reports a missing vendored schema', () => {
    const root = copy();
    execFileSync('rm', [join(root, 'tooling/tests/fixtures/render.schema.json')]);
    expect(checkAll(root).join()).toMatch(/render\.schema\.json is missing/);
  });
  it('main passes, fails with the four-part message, and rewrites the docs', async () => {
    const root = copy();
    expect(await main([], root)).toBe(0);
    const docs = join(root, 'docs/setup/manual-setup.md');
    writeFileSync(docs, readFileSync(docs, 'utf8').replace('Phase 0', 'Phase X'));
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main([], root)).toBe(1);
    expect(String(err.mock.calls[0]?.[0])).toMatch(/ask Chris/);
    expect(await main(['--write-docs'], root)).toBe(0);
    expect(await main([], root)).toBe(0);
  });
  it('--write-docs fails without the page', async () => {
    const root = copy();
    execFileSync('rm', [join(root, 'docs/setup/manual-setup.md')]);
    await expect(main(['--write-docs'], root)).rejects.toThrow(/missing/);
  });
});
