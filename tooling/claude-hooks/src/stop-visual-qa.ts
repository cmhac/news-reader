import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { changedAgainstBase } from '../../src/changed-files.js';
import { formatFailure } from '../../src/message.js';
import {
  checkReport,
  featureDir,
  frontendFiles,
  hashFiles,
  reportPathFor,
  type Report,
} from '../../src/qa-report.js';
import { loadScopes, SCOPES_FILE } from '../../src/scopes.js';
import { block, run, type HookInput } from './io.js';

export interface Deps {
  root: string;
  warn: (s: string) => void;
}

/** Stop hook: blocks finishing while changed frontend files have no current visual QA report. */
export function handle(input: HookInput, deps: Deps): string | undefined {
  const { root, warn } = deps;
  const files = frontendFiles(changedAgainstBase(root), loadScopes(SCOPES_FILE));
  if (files.length === 0) return undefined;
  let path: string;
  try {
    path = join(root, reportPathFor(featureDir(root)));
  } catch (e) {
    warn(`visual QA hook skipped: ${(e as Error).message}`);
    return undefined;
  }
  const report: Report | null = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
  const result = checkReport(files, hashFiles(files, root), report);
  if (result.ok) return undefined;
  const message = formatFailure({
    check: `Visual QA report: ${result.reason}`,
    reproduce: 'pnpm gate qa-report --check',
    fix: [
      'Use the visual-qa skill: run the layout check, then review every changed screen in light, dark and e-ink modes and fix what you find.',
      'Add a Playwright regression test in apps/client/tests/ui/ for each layout bug you fix.',
      'Write the report with pnpm gate qa-report --write, fill in its findings, and commit it.',
      'Threads cannot post recordings (GitHub blocks the route they need). Run pnpm record:ui and tell Chris where the clips are; he uploads them.',
    ],
    doNot: ['write the report without actually reviewing the screens'],
  });
  if (input['stop_hook_active'] === true) {
    warn(message);
    return undefined;
  }
  return block(message);
}

/* v8 ignore start */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run((input) =>
    handle(input, {
      root: process.env['CLAUDE_PROJECT_DIR'] ?? String(input['cwd'] ?? '.'),
      warn: (s) => process.stderr.write(`${s}\n`),
    }),
  );
}
/* v8 ignore stop */
