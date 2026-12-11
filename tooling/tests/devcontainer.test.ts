import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { check, main, readRepo, stripJsonComments, type RepoFiles } from '../src/devcontainer.js';

const GOOD_JSON = `// comment
{
  "build": { "dockerfile": "Dockerfile" },
  "features": {
    "ghcr.io/devcontainers/features/node:1": { "version": "22" },
    "ghcr.io/devcontainers/features/docker-in-docker:2": {},
    "ghcr.io/devcontainers/features/github-cli:1": {},
    "ghcr.io/anthropics/devcontainer-features/claude-code:1.0": {},
  },
  /* block comment with "quotes" */
  "hostRequirements": { "cpus": 4 },
  "onCreateCommand": { "a": "sudo corepack enable", "b": "pnpm install && pnpm exec playwright install chromium" },
  "updateContentCommand": "pnpm install --frozen-lockfile",
  "postCreateCommand": ["bash", "-c", "pnpm install && test -x hooks/pre-commit && test -x hooks/pre-push"],
  "forwardPorts": [5173, 54321, 54323],
  "portsAttributes": {
    "5173": { "label": "Web" },
    "54321": { "label": "API" },
    "54323": { "label": "Studio // not a comment" }
  },
  "containerEnv": { "PLAYWRIGHT_BROWSERS_PATH": "/home/vscode/.cache/ms-playwright", "SOME_TOKEN": "\${localEnv:SOME_TOKEN}", "EDITOR": "vim" }
}
`;

const GOOD_DOCKERFILE = `FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04
ARG SUPABASE_CLI_VERSION=3.5.0
ARG PYTHON_VERSION=3.11
RUN uv python install "\${PYTHON_VERSION}" --default
COPY --from=ghcr.io/astral-sh/uv:0.11.32 /uv /uvx /usr/local/bin/
RUN apt-get install -y ffmpeg
`;

const DEPLOY_DEV = `jobs:
  migrate:
    steps:
      - uses: supabase/setup-cli@689adcfb # v3.2.0
        with:
          version: 3.5.0
`;

function good(): RepoFiles {
  return {
    devcontainer: GOOD_JSON,
    dockerfile: GOOD_DOCKERFILE,
    nodeVersion: '22\n',
    pythonVersion: '3.11\n',
    deployDev: DEPLOY_DEV,
  };
}

function edit(over: Partial<RepoFiles>): RepoFiles {
  return { ...good(), ...over };
}

function json(fn: (j: Record<string, unknown>) => void): string {
  const j = JSON.parse(stripJsonComments(GOOD_JSON)) as Record<string, unknown>;
  fn(j);
  return JSON.stringify(j);
}

describe('stripJsonComments', () => {
  it('removes line and block comments and trailing commas, keeps strings intact', () => {
    const out = JSON.parse(stripJsonComments('{"a": "x // y /* z */", /* c */ "b": [1,], // d\n}'));
    expect(out).toEqual({ a: 'x // y /* z */', b: [1] });
  });
  it('drops an unterminated block comment to the end', () => {
    expect(stripJsonComments('{"a": 1} /* open')).toBe('{"a": 1} ');
  });
  it('keeps escaped quotes inside strings', () => {
    expect(JSON.parse(stripJsonComments('{"a": "say \\"hi\\" // no"}'))).toEqual({
      a: 'say "hi" // no',
    });
  });
});

describe('check', () => {
  it('passes a good config', () => {
    expect(check(good())).toEqual([]);
  });

  it('fails on unparsable JSON', () => {
    expect(check(edit({ devcontainer: '{ nope' }))[0]).toMatch(/cannot be parsed/);
  });

  it('requires the Dockerfile build', () => {
    expect(check(edit({ devcontainer: json((j) => delete j.build) })).join()).toMatch(
      /build\.dockerfile/,
    );
  });

  it('requires the Node version from .node-version', () => {
    expect(check(edit({ nodeVersion: '24\n' })).join()).toMatch(/Node feature version "22".*"24"/);
  });

  it('requires the Python version from .python-version', () => {
    expect(check(edit({ pythonVersion: '3.12\n' })).join()).toMatch(
      /PYTHON_VERSION "3\.11".*"3\.12"/,
    );
    expect(
      check(edit({ dockerfile: GOOD_DOCKERFILE.replace(/RUN uv python.*\n/, '') })).join(),
    ).toMatch(/uv python install/);
  });

  it('requires the node feature and the other features to exist', () => {
    const p = check(edit({ devcontainer: json((j) => (j.features = {})) })).join('\n');
    expect(p).toMatch(/Node feature version "\(missing\)"/);
    expect(p).toMatch(/docker-in-docker/);
    expect(p).toMatch(/github-cli/);
    expect(p).toMatch(/claude-code/);
  });

  it('reports missing features and ports when the keys are absent', () => {
    const p = check(
      edit({
        devcontainer: json((j) => {
          delete j.features;
          delete j.forwardPorts;
        }),
      }),
    ).join('\n');
    expect(p).toMatch(/Node feature version "\(missing\)"/);
    expect(p).toMatch(/forwardPorts must include 5173/);
  });

  it('requires a pinned Claude Code feature tag', () => {
    const p = check(
      edit({
        devcontainer: json((j) => {
          const f = j.features as Record<string, unknown>;
          delete f['ghcr.io/anthropics/devcontainer-features/claude-code:1.0'];
          f['ghcr.io/anthropics/devcontainer-features/claude-code'] = {};
        }),
      }),
    );
    expect(p.join()).toMatch(/claude-code/);
  });

  it('rejects native build tools', () => {
    const p = check(
      edit({
        devcontainer: json((j) => {
          (j.features as Record<string, unknown>)['ghcr.io/devcontainers/features/java:1'] = {};
        }),
        dockerfile: GOOD_DOCKERFILE + 'RUN apt-get install -y xvfb\n',
      }),
    );
    expect(p.join('\n')).toMatch(/native build tool.*java/);
    expect(p.join('\n')).toMatch(/Dockerfile installs a native build tool/);
  });

  it('requires the lifecycle commands', () => {
    const p = check(
      edit({
        devcontainer: json((j) => {
          delete j.onCreateCommand;
          j.updateContentCommand = 'echo';
          j.postCreateCommand = 'pnpm install';
        }),
      }),
    ).join('\n');
    expect(p).toMatch(/onCreateCommand.*corepack enable/);
    expect(p).toMatch(/onCreateCommand.*playwright install/);
    expect(p).toMatch(/updateContentCommand.*pnpm install/);
    expect(p).toMatch(/postCreateCommand.*pre-commit/);
    expect(p).toMatch(/postCreateCommand.*pre-push/);
  });

  it('requires forwarded, labelled ports and none public', () => {
    const p = check(
      edit({
        devcontainer: json((j) => {
          j.forwardPorts = [5173, 9999];
          j.portsAttributes = { '5173': { label: 'Web', visibility: 'public' } };
        }),
      }),
    ).join('\n');
    expect(p).toMatch(/forwardPorts.*54321/);
    expect(p).toMatch(/forwardPorts.*54323/);
    expect(p).toMatch(/9999.*label/);
    expect(p).toMatch(/public/);
  });

  it('accepts no portsAttributes only when no ports are forwarded', () => {
    const p = check(edit({ devcontainer: json((j) => delete j.portsAttributes) })).join('\n');
    expect(p).toMatch(/5173.*label/);
  });

  it('requires the browsers folder in containerEnv', () => {
    expect(check(edit({ devcontainer: json((j) => delete j.containerEnv) })).join()).toMatch(
      /PLAYWRIGHT_BROWSERS_PATH/,
    );
  });

  it('requires at least 4 cores', () => {
    expect(
      check(edit({ devcontainer: json((j) => (j.hostRequirements = { cpus: 2 })) })).join(),
    ).toMatch(/at least 4/);
    expect(check(edit({ devcontainer: json((j) => delete j.hostRequirements) })).join()).toMatch(
      /at least 4/,
    );
  });

  it('rejects secret values in env and secret shapes anywhere, without printing them', () => {
    const p = check(
      edit({
        devcontainer: json((j) => {
          j.remoteEnv = { API_KEY: 'abc123', OK_VAR: 'x' };
          j.containerEnv = { DB_PASSWORD: '' };
          j.name = 'ghp_' + 'a'.repeat(36);
        }),
      }),
    ).join('\n');
    expect(p).toMatch(/remoteEnv\.API_KEY/);
    expect(p).not.toMatch(/abc123/);
    expect(p).not.toMatch(/DB_PASSWORD/);
    expect(p).toMatch(/github-token/);
    expect(p).not.toMatch(/ghp_a/);
  });

  it('requires the Supabase CLI version CI pins', () => {
    const p = check(edit({ dockerfile: GOOD_DOCKERFILE.replace('3.5.0', '3.4.0') })).join();
    expect(p).toMatch(/SUPABASE_CLI_VERSION "3\.4\.0".*"3\.5\.0"/);
    expect(check(edit({ deployDev: 'jobs: {}\n' })).join()).toMatch(/\(not found\)/);
    expect(
      check(
        edit({ dockerfile: 'FROM x\nCOPY --from=ghcr.io/astral-sh/uv:1.0.0 /uv /\nRUN ffmpeg\n' }),
      ).join(),
    ).toMatch(/SUPABASE_CLI_VERSION "\(missing\)"/);
  });

  it('requires pinned uv and ffmpeg', () => {
    const p = check(edit({ dockerfile: 'ARG SUPABASE_CLI_VERSION=3.5.0\n' })).join('\n');
    expect(p).toMatch(/uv/);
    expect(p).toMatch(/ffmpeg/);
  });
});

describe('readRepo and main', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  function repo(files: RepoFiles): string {
    const root = mkdtempSync(join(tmpdir(), 'dc-'));
    dirs.push(root);
    mkdirSync(join(root, '.devcontainer'));
    mkdirSync(join(root, '.github/workflows'), { recursive: true });
    writeFileSync(join(root, '.devcontainer/devcontainer.json'), files.devcontainer);
    writeFileSync(join(root, '.devcontainer/Dockerfile'), files.dockerfile);
    writeFileSync(join(root, '.node-version'), files.nodeVersion);
    writeFileSync(join(root, '.python-version'), files.pythonVersion);
    writeFileSync(join(root, '.github/workflows/deploy-dev.yml'), files.deployDev);
    return root;
  }

  it('reads the files and returns 0 for a good repo', async () => {
    const root = repo(good());
    expect(readRepo(root).nodeVersion).toBe('22\n');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await main([], root)).toBe(0);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/passed/));
  });

  it('returns 1 with a four-part message when a rule fails', async () => {
    const root = repo(edit({ nodeVersion: '24\n' }));
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--root', root])).toBe(1);
    expect(err.mock.calls[0]?.[0]).toMatch(/FAILED: [\s\S]*Node feature[\s\S]*Reproduce/);
  });

  it('falls back to the given root when --root has no value', async () => {
    const root = repo(good());
    vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await main(['--root'], root)).toBe(0);
  });

  it('returns 2 when a file is missing', async () => {
    const root = repo(good());
    rmSync(join(root, '.devcontainer/Dockerfile'));
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main([], root)).toBe(2);
    expect(err.mock.calls[0]?.[0]).toMatch(/Dockerfile/);
  });

  it('passes on the real repo files', async () => {
    const root = resolve(import.meta.dirname, '../..');
    expect(check(readRepo(root))).toEqual([]);
  });
});
