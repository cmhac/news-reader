import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { scanText } from './deploy/secrets-scan.js';
import { formatFailure } from './message.js';

/** The files the Codespaces dev container is checked against (spec 036, contracts/devcontainer-gate.md). */
export interface RepoFiles {
  devcontainer: string;
  dockerfile: string;
  nodeVersion: string;
  pythonVersion: string;
  deployDev: string;
}

export const PATHS: Record<keyof RepoFiles, string> = {
  devcontainer: '.devcontainer/devcontainer.json',
  dockerfile: '.devcontainer/Dockerfile',
  nodeVersion: '.node-version',
  pythonVersion: '.python-version',
  deployDev: '.github/workflows/deploy-dev.yml',
};

const REQUIRED_PORTS = [5173, 54321, 54323];
const MIN_CPUS = 4;
const NATIVE = /java|android|xvfb|desktop-lite|openjdk|gradle/i;
const SECRET_NAME = /TOKEN|SECRET|KEY|PASSWORD|CREDENTIAL/i;

/** JSON with comments (devcontainer.json) to plain JSON: drops comments and trailing commas outside strings. */
export function stripJsonComments(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const c = text[i] as string;
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
    } else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 ? text.length : end + 2;
    } else {
      out += c;
      i++;
    }
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

function commandText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.join(' ');
  if (value && typeof value === 'object') return Object.values(value).map(commandText).join(' ');
  return '';
}

function featureEntry(
  features: Record<string, unknown>,
  id: string,
): [string, unknown] | undefined {
  return Object.entries(features).find(([k]) => k === id || k.startsWith(`${id}:`));
}

function featureVersion(features: Record<string, unknown>, id: string): string {
  const entry = featureEntry(features, id);
  const options = entry?.[1] as { version?: unknown } | undefined;
  return typeof options?.version === 'string' ? options.version : '(missing)';
}

/** Every rule from data-model.md; returns one line per problem (empty when the config passes). */
export function check(files: RepoFiles): string[] {
  const problems: string[] = [];
  const dc = PATHS.devcontainer;
  let config: Record<string, unknown>;
  try {
    config = JSON.parse(stripJsonComments(files.devcontainer)) as Record<string, unknown>;
  } catch (e) {
    return [`${dc} cannot be parsed: ${(e as Error).message}`];
  }

  const build = config.build as { dockerfile?: unknown } | undefined;
  if (build?.dockerfile !== 'Dockerfile')
    problems.push(`${dc}: build.dockerfile must be "Dockerfile" (the file beside it).`);

  const features = (config.features ?? {}) as Record<string, unknown>;
  const node = featureVersion(features, 'ghcr.io/devcontainers/features/node');
  if (node !== files.nodeVersion.trim())
    problems.push(
      `${dc}: Node feature version "${node}" must equal .node-version "${files.nodeVersion.trim()}".`,
    );
  const python = /^ARG PYTHON_VERSION=(\S+)\s*$/m.exec(files.dockerfile)?.[1] ?? '(missing)';
  if (python !== files.pythonVersion.trim())
    problems.push(
      `${PATHS.dockerfile}: PYTHON_VERSION "${python}" must equal .python-version "${files.pythonVersion.trim()}".`,
    );
  if (!/uv python install "?\$\{PYTHON_VERSION\}"? --default/.test(files.dockerfile))
    problems.push(
      `${PATHS.dockerfile}: install Python with: uv python install "\${PYTHON_VERSION}" --default.`,
    );
  for (const id of [
    'ghcr.io/devcontainers/features/docker-in-docker',
    'ghcr.io/devcontainers/features/github-cli',
  ])
    if (!featureEntry(features, id)) problems.push(`${dc}: feature ${id} is missing.`);
  const claude = Object.keys(features).some((k) =>
    /^ghcr\.io\/anthropics\/devcontainer-features\/claude-code:\d/.test(k),
  );
  if (!claude)
    problems.push(
      `${dc}: feature ghcr.io/anthropics/devcontainer-features/claude-code is missing or has no pinned tag (e.g. :1.0).`,
    );
  for (const k of Object.keys(features))
    if (NATIVE.test(k))
      problems.push(`${dc}: native build tool feature ${k} is out of scope (spec 036 FR-013).`);
  if (NATIVE.test(files.dockerfile))
    problems.push(
      `${PATHS.dockerfile}: Dockerfile installs a native build tool (Java, Android, xvfb); out of scope (FR-013).`,
    );

  const onCreate = commandText(config.onCreateCommand);
  for (const want of ['corepack enable', 'pnpm install', 'playwright install'])
    if (!onCreate.includes(want)) problems.push(`${dc}: onCreateCommand must run "${want}".`);
  if (!commandText(config.updateContentCommand).includes('pnpm install'))
    problems.push(`${dc}: updateContentCommand must run "pnpm install".`);
  const postCreate = commandText(config.postCreateCommand);
  for (const want of ['pnpm install', 'pre-commit', 'pre-push'])
    if (!postCreate.includes(want))
      problems.push(
        `${dc}: postCreateCommand must run pnpm install and fail unless the git hooks exist (missing "${want}").`,
      );

  const ports = Array.isArray(config.forwardPorts) ? (config.forwardPorts as unknown[]) : [];
  for (const p of REQUIRED_PORTS)
    if (!ports.includes(p)) problems.push(`${dc}: forwardPorts must include ${p}.`);
  const attrs = (config.portsAttributes ?? {}) as Record<string, { label?: unknown }>;
  for (const p of ports)
    if (typeof attrs[String(p)]?.label !== 'string')
      problems.push(`${dc}: forwarded port ${String(p)} needs a portsAttributes label.`);
  if (/"visibility"\s*:\s*"public"/.test(JSON.stringify(config)))
    problems.push(`${dc}: no port may be public; Codespaces keeps forwarded ports private.`);

  const cpus = (config.hostRequirements as { cpus?: unknown } | undefined)?.cpus;
  if (typeof cpus !== 'number' || cpus < MIN_CPUS)
    problems.push(`${dc}: hostRequirements.cpus must be at least ${MIN_CPUS}.`);

  const browsers = (config.containerEnv as Record<string, unknown> | undefined)
    ?.PLAYWRIGHT_BROWSERS_PATH;
  if (typeof browsers !== 'string' || !browsers)
    problems.push(
      `${dc}: containerEnv.PLAYWRIGHT_BROWSERS_PATH must name the browsers folder (the Snug gate looks there).`,
    );
  for (const key of ['containerEnv', 'remoteEnv']) {
    const env = (config[key] ?? {}) as Record<string, unknown>;
    for (const [name, value] of Object.entries(env))
      if (SECRET_NAME.test(name) && typeof value === 'string' && value && !value.startsWith('${'))
        problems.push(
          `${dc}: ${key}.${name} holds a value; secrets never go in the repo (set them as Codespaces secrets).`,
        );
  }
  for (const [file, text] of [
    [dc, files.devcontainer],
    [PATHS.dockerfile, files.dockerfile],
  ] as const)
    for (const f of scanText(file, text, []))
      problems.push(`${file}:${f.line}: looks like a secret (${f.rule}); remove it.`);

  const pinned =
    /supabase\/setup-cli@[^\n]*\n\s*with:\s*\n\s*version:\s*['"]?([\d.]+)/.exec(
      files.deployDev,
    )?.[1] ?? '(not found)';
  const arg = /^ARG SUPABASE_CLI_VERSION=([\d.]+)\s*$/m.exec(files.dockerfile)?.[1] ?? '(missing)';
  if (arg !== pinned)
    problems.push(
      `${PATHS.dockerfile}: SUPABASE_CLI_VERSION "${arg}" must equal the version ${PATHS.deployDev} pins "${pinned}".`,
    );
  if (!/COPY --from=ghcr\.io\/astral-sh\/uv:\d+\.\d+\.\d+ /.test(files.dockerfile))
    problems.push(`${PATHS.dockerfile}: copy uv from ghcr.io/astral-sh/uv at a pinned version.`);
  if (!/\bffmpeg\b/.test(files.dockerfile))
    problems.push(`${PATHS.dockerfile}: install ffmpeg (pnpm record:ui needs it).`);

  return problems;
}

export function readRepo(root: string): RepoFiles {
  const out = {} as RepoFiles;
  for (const [key, path] of Object.entries(PATHS) as [keyof RepoFiles, string][])
    out[key] = readFileSync(join(root, path), 'utf8');
  return out;
}

export async function main(args: string[], root = '.'): Promise<number> {
  const dir = args.includes('--root') ? (args[args.indexOf('--root') + 1] ?? root) : root;
  let files: RepoFiles;
  try {
    files = readRepo(dir);
  } catch (e) {
    console.error(`Dev container check could not read its files: ${(e as Error).message}`);
    return 2;
  }
  const problems = check(files);
  if (!problems.length) {
    console.log('Dev container check passed.');
    return 0;
  }
  console.error(
    formatFailure({
      check: `Dev container config (spec 036):\n  ${problems.join('\n  ')}`,
      reproduce: 'pnpm gate devcontainer',
      fix: [
        'Fix each line above in .devcontainer/ so the container matches what CI uses.',
        'When a version changes on purpose (.node-version, .python-version, the Supabase CLI in deploy-dev.yml), change it in .devcontainer/ in the same pull request.',
      ],
      doNot: ['put a secret value in devcontainer.json or the Dockerfile'],
    }),
  );
  return 1;
}
