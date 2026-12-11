import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { parse } from 'yaml';
import { formatFailure } from '../message.js';
import {
  loadRequiredEnv,
  validateEnvExamples,
  validateRequiredEnv,
  type RequiredVar,
} from './required-env.js';

export const DOCS_FILE = 'docs/setup/manual-setup.md';
export const TABLE_START = '<!-- required-env:start -->';
export const TABLE_END = '<!-- required-env:end -->';
const RENDER_SCHEMA = 'tooling/tests/fixtures/render.schema.json';

type Json = Record<string, unknown>;
const asObject = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/* ---------- manual-setup page ---------- */

const cell = (s: string): string => s.replace(/\|/g, '\\|');

export function renderTables(vars: RequiredVar[]): string {
  const phases = [...new Set(vars.map((v) => v.phase))].sort((a, b) => a - b);
  const blocks = phases.map((phase) => {
    const rows = vars
      .filter((v) => v.phase === phase)
      .map(
        (v) =>
          `| \`${v.name}\` | ${v.kind} | ${v.store} | ${v.environments.join(', ')} | ${cell(v.where)} | ${cell(v.failure_if_missing)} |`,
      );
    return [
      `### Phase ${phase}`,
      '',
      '| Name | Kind | Stored in | Environments | Where to set it | If it is missing |',
      '| --- | --- | --- | --- | --- | --- |',
      ...rows,
    ].join('\n');
  });
  return `${TABLE_START}\n${blocks.join('\n\n')}\n${TABLE_END}`;
}

export function checkDocs(vars: RequiredVar[], docs: string | null): string[] {
  if (docs === null) return [`${DOCS_FILE} is missing`];
  const start = docs.indexOf(TABLE_START);
  const end = docs.indexOf(TABLE_END);
  if (start === -1 || end === -1 || end < start)
    return [`${DOCS_FILE} needs the generated block between ${TABLE_START} and ${TABLE_END}`];
  const actual = docs.slice(start, end + TABLE_END.length);
  return actual === renderTables(vars)
    ? []
    : [
        `${DOCS_FILE} is out of date with deploy/required-env.yaml: run pnpm gate deploy-config --write-docs`,
      ];
}

export function writeDocs(vars: RequiredVar[], docs: string): string {
  const start = docs.indexOf(TABLE_START);
  const end = docs.indexOf(TABLE_END);
  if (start === -1 || end === -1 || end < start)
    throw new Error(`${DOCS_FILE} needs the ${TABLE_START} and ${TABLE_END} markers`);
  return docs.slice(0, start) + renderTables(vars) + docs.slice(end + TABLE_END.length);
}

/* ---------- render.yaml ---------- */

export function checkRender(text: string, schema: object, secretNames: string[]): string[] {
  const doc = parse(text) as unknown;
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false });
  const validate = ajv.compile(schema);
  if (!validate(doc)) {
    const errors = validate.errors as { instancePath: string; message?: string }[];
    return errors.map((e) => `render.yaml ${e.instancePath || '/'}: ${e.message}`);
  }
  const problems: string[] = [];
  const root = asObject(doc);
  if (asList(root.services).length)
    problems.push('render.yaml: services must live inside an environment');
  for (const project of asList(root.projects).map(asObject)) {
    for (const env of asList(project.environments).map(asObject)) {
      const envName = String(env.name);
      if (!['dev', 'prod'].includes(envName))
        problems.push(`render.yaml: environment "${envName}" must be dev or prod`);
      for (const svc of asList(env.services).map(asObject)) {
        if (!String(svc.name).endsWith(`-${envName}`))
          problems.push(`render.yaml: service "${String(svc.name)}" must end with -${envName}`);
        for (const v of asList(svc.envVars).map(asObject)) {
          if (!secretNames.includes(String(v.key))) continue;
          if (v.value !== undefined || v.sync !== false)
            problems.push(
              `render.yaml: secret ${String(v.key)} must be declared with sync: false and no value`,
            );
        }
      }
      for (const group of asList(env.envVarGroups).map(asObject)) {
        for (const v of asList(group.envVars).map(asObject)) {
          if (secretNames.includes(String(v.key)))
            problems.push(
              `render.yaml: secret ${String(v.key)} must not be in an environment group; set it by hand in the Render dashboard`,
            );
        }
      }
    }
  }
  return problems;
}

/* ---------- Vercel ---------- */

export function checkVercel(clientJson: string, prodJson: string | null): string[] {
  const problems: string[] = [];
  const client = asObject(JSON.parse(clientJson));
  const enabled = asObject(client.git).deploymentEnabled;
  const disabled =
    enabled === false || Object.values(asObject(enabled)).some((value) => value === false);
  if (disabled || asObject(client.github).enabled === false)
    problems.push(
      'apps/client/vercel.json turns off Git deployments, which would also stop news-reader-dev (it shares this file with prod)',
    );
  if (prodJson === null) return [...problems, 'deploy/vercel-prod.project.json is missing'];
  const prod = asObject(JSON.parse(prodJson));
  if (prod.rootDirectory !== 'apps/client')
    problems.push('deploy/vercel-prod.project.json: rootDirectory must be apps/client');
  if (prod.gitRepository !== null)
    problems.push(
      'deploy/vercel-prod.project.json: gitRepository must be null (no Git connection)',
    );
  if (!/phase 4/i.test(String(prod.note)))
    problems.push(
      'deploy/vercel-prod.project.json: note must say the project is created in phase 4',
    );
  return problems;
}

/** Spec 046: the Git-connected dev project builds only main; previews are off. */
export function checkVercelDev(devJson: string | null): string[] {
  const file = 'deploy/vercel-dev.project.json';
  if (devJson === null) return [`${file} is missing`];
  const dev = asObject(JSON.parse(devJson));
  const problems: string[] = [];
  if (dev.previewDeploymentsDisabled !== true)
    problems.push(`${file}: previewDeploymentsDisabled must be true (no preview deployments)`);
  if (dev.productionBranch !== 'main')
    problems.push(`${file}: productionBranch must be main (only main deploys dev)`);
  if (dev.rootDirectory !== 'apps/client')
    problems.push(`${file}: rootDirectory must be apps/client`);
  if (typeof dev.gitRepository !== 'string' || dev.gitRepository === '')
    problems.push(`${file}: gitRepository must name the connected repository`);
  if (!/preview deployments are off/i.test(String(dev.note)))
    problems.push(`${file}: note must say preview deployments are off`);
  return problems;
}

/* ---------- workflows ---------- */

/** Third-party actions need an exact version or commit; this repo's own composite actions are pinned by the commit itself. */
const PINNED =
  /^(?:[\w.-]+\/[\w.-]+@(?:v\d+\.\d+\.\d+|[0-9a-f]{40})|\.\/\.github\/actions\/[\w-]+)$/;
const FORBIDDEN =
  /gh\s+pr\s+(?:merge|review)|\/merge\b|\/protection\b|actions\/secrets|--auto\b|--admin\b/;

function eachStep(doc: Json): { job: string; step: Json }[] {
  return Object.entries(asObject(doc.jobs)).flatMap(([job, def]) =>
    asList(asObject(def).steps).map((step) => ({ job, step: asObject(step) })),
  );
}

export function checkWorkflowCommon(name: string, text: string, doc: Json): string[] {
  const p: string[] = [];
  const at = (msg: string): void => void p.push(`${name}: ${msg}`);
  if (!doc.permissions) at('needs a top-level permissions block');
  const writes = (perm: unknown): boolean =>
    typeof perm === 'string'
      ? perm.includes('write')
      : Object.values(asObject(perm)).includes('write');
  if (writes(doc.permissions)) at('must not grant write permissions');
  for (const [job, def] of Object.entries(asObject(doc.jobs))) {
    if (writes(asObject(def).permissions)) at(`job ${job} must not grant write permissions`);
    if (JSON.stringify(asObject(def).env ?? {}).includes('secrets.'))
      at(`job ${job} passes a secret at job level; pass it in the env of the step that uses it`);
  }
  if (JSON.stringify(asObject(doc.env ?? {})).includes('secrets.'))
    at('passes a secret at workflow level; pass it in the env of the step that uses it');
  for (const { job, step } of eachStep(doc)) {
    const uses = typeof step.uses === 'string' ? step.uses : null;
    if (uses && !PINNED.test(uses))
      at(`job ${job}: ${uses} must be pinned to an exact version or commit`);
    const where = `job ${job}`;
    for (const field of ['run', 'if', 'with'] as const) {
      if (JSON.stringify(step[field] ?? '').includes('secrets.'))
        at(`${where}: a secret appears in ${field}; use the step env`);
    }
    const run = typeof step.run === 'string' ? step.run : '';
    const secretKeys = Object.entries(asObject(step.env))
      .filter(([, v]) => String(v).includes('secrets.'))
      .map(([k]) => k);
    for (const key of secretKeys) {
      const printed = new RegExp(`(?:echo|printf|cat)[^\\n]*\\$\\{?${key}\\b`);
      if (printed.test(run)) at(`${where}: prints ${key}`);
    }
    if (
      /set\s+-\w*x|printenv|(?:^|\n)\s*env\s*(?:$|\n|\|)|curl[^\n]*\s(?:-v|--verbose)\b/.test(run)
    )
      at(`${where}: may print the environment`);
  }
  if (FORBIDDEN.test(text))
    at('must not merge, approve, or change protection or repository secrets');
  return p;
}

/** Every secret a workflow reads must be declared in required-env as a github-actions secret (FR-009). */
export function checkWorkflowSecrets(name: string, text: string, vars: RequiredVar[]): string[] {
  const declared = new Set(
    vars.filter((v) => v.kind === 'secret' && v.store === 'github-actions').map((v) => v.name),
  );
  const used = [...text.matchAll(/secrets\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1] as string);
  return [...new Set(used)]
    .filter((n) => n !== 'GITHUB_TOKEN' && !declared.has(n))
    .map(
      (n) =>
        `${name}: secret ${n} is not declared in deploy/required-env.yaml (store github-actions)`,
    );
}

export function checkDevWorkflow(text: string): string[] {
  const doc = asObject(parse(text));
  const p = checkWorkflowCommon('deploy-dev.yml', text, doc);
  const on = asObject(doc.on);
  const push = asObject(on.push);
  if (JSON.stringify(push.branches) !== '["main"]' || push.tags !== undefined)
    p.push('deploy-dev.yml: must run on pushes to main only');
  if (Object.keys(on).some((k) => !['push', 'workflow_dispatch'].includes(k)))
    p.push('deploy-dev.yml: only push and workflow_dispatch may trigger it');
  const concurrency = asObject(doc.concurrency);
  if (!concurrency.group || concurrency['cancel-in-progress'] !== false)
    p.push('deploy-dev.yml: needs a concurrency group with cancel-in-progress: false');
  if (/_PROD\b|VERCEL_|RENDER_DEPLOY_HOOKS/.test(text))
    p.push('deploy-dev.yml: must not use any prod secret');
  return p;
}

export function checkPreviewWorkflow(text: string): string[] {
  const doc = asObject(parse(text));
  const p = checkWorkflowCommon('migration-preview.yml', text, doc);
  if (Object.keys(asObject(doc.on)).join() !== 'pull_request')
    p.push('migration-preview.yml: only pull_request may trigger it (never pull_request_target)');
  if (/--no-dry-run|db push(?![^\n]*--dry-run)|--yes/.test(text.replace(/^\s*#.*$/gm, '')))
    p.push('migration-preview.yml: must never apply anything');
  return p;
}

const RELEASE_CHAIN: Record<string, { needs: string[]; output: string }> = {
  'dev-check': { needs: ['preflight'], output: 'migrate' },
  'migrate-prod': { needs: ['preflight', 'dev-check'], output: 'migrate' },
  'render-hooks': { needs: ['preflight', 'migrate-prod'], output: 'hooks' },
  'web-prod': { needs: ['preflight', 'render-hooks'], output: 'web' },
};

export function checkReleaseWorkflow(text: string): string[] {
  const doc = asObject(parse(text));
  const p = checkWorkflowCommon('release.yml', text, doc);
  const on = asObject(doc.on);
  const push = asObject(on.push);
  // Full-release tags only: pre-release tags (vX.Y.Z-dev.N, test tags) never reach prod (spec 031).
  if (JSON.stringify(push.tags) !== '["v*","!v*-*"]' || push.branches !== undefined)
    p.push('release.yml: must run on full-release v* tags only (tags: v*, !v*-*)');
  if (Object.keys(on).join() !== 'push') p.push('release.yml: only a tag push may trigger it');
  const jobs = asObject(doc.jobs);
  if (!jobs.preflight) p.push('release.yml: needs a preflight job');
  for (const [name, want] of Object.entries(RELEASE_CHAIN)) {
    const job = asObject(jobs[name]);
    if (!jobs[name]) {
      p.push(`release.yml: needs a ${name} job`);
      continue;
    }
    const needs = [job.needs].flat().map(String);
    if (want.needs.some((n) => !needs.includes(n)))
      p.push(`release.yml: ${name} must need ${want.needs.join(' and ')}`);
    if (!String(job.if).includes(`needs.preflight.outputs.${want.output} == 'true'`))
      p.push(`release.yml: ${name} must run only when preflight says ${want.output}=true`);
  }
  return p;
}

/* ---------- everything ---------- */

const read = (root: string, path: string): string | null =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null;

export function checkAll(root = '.'): string[] {
  const vars = loadRequiredEnv(root);
  const secrets = vars.filter((v) => v.kind === 'secret').map((v) => v.name);
  const problems = [
    ...validateRequiredEnv(vars, root),
    ...validateEnvExamples(vars, root),
    ...checkDocs(vars, read(root, DOCS_FILE)),
  ];
  const render = read(root, 'render.yaml');
  const schema = read(root, RENDER_SCHEMA);
  if (render === null) problems.push('render.yaml is missing');
  else if (schema === null) problems.push(`${RENDER_SCHEMA} is missing`);
  else problems.push(...checkRender(render, JSON.parse(schema) as object, secrets));
  problems.push(
    ...checkVercel(
      read(root, 'apps/client/vercel.json') ?? '{}',
      read(root, 'deploy/vercel-prod.project.json'),
    ),
    ...checkVercelDev(read(root, 'deploy/vercel-dev.project.json')),
  );
  for (const [file, check] of [
    ['deploy-dev.yml', checkDevWorkflow],
    ['release.yml', checkReleaseWorkflow],
  ] as const) {
    const text = read(root, `.github/workflows/${file}`);
    problems.push(...(text === null ? [`.github/workflows/${file} is missing`] : check(text)));
  }
  const preview = read(root, '.github/workflows/migration-preview.yml');
  problems.push(
    ...(preview === null
      ? ['.github/workflows/migration-preview.yml is missing']
      : checkPreviewWorkflow(preview)),
  );
  for (const file of [
    'deploy-dev.yml',
    'release.yml',
    'ci.yml',
    'migration-preview.yml',
    'device-builds.yml',
  ]) {
    const text = read(root, `.github/workflows/${file}`);
    if (text !== null) problems.push(...checkWorkflowSecrets(file, text, vars));
  }
  return problems;
}

export async function main(args: string[], root = '.'): Promise<number> {
  if (args.includes('--write-docs')) {
    const docs = read(root, DOCS_FILE);
    if (docs === null) throw new Error(`${DOCS_FILE} is missing`);
    writeFileSync(join(root, DOCS_FILE), writeDocs(loadRequiredEnv(root), docs));
    return 0;
  }
  const problems = checkAll(root);
  if (!problems.length) return 0;
  console.error(
    formatFailure({
      check: `Deploy config:\n  ${problems.join('\n  ')}`,
      reproduce: 'pnpm gate deploy-config',
      fix: [
        'Fix each problem in the file it names.',
        'After editing deploy/required-env.yaml, run: pnpm gate deploy-config --write-docs',
        'Add a regression test in tooling/tests/deploy/ for any new rule you need.',
      ],
      doNot: ['put a secret value in any file', 'weaken a rule to make this pass'],
    }),
  );
  return 1;
}
