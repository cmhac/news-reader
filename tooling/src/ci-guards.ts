import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { changedSince } from './changed-files.js';
import { formatFailure } from './message.js';

const FLOORS = 'tooling/coverage-floors.json';
const BASELINE = 'tooling/snug/baseline.yaml';
const APPROVAL = /^Snug-baseline-approved-by:\s*cmhac\s*$/m;

type Floors = Record<string, Record<string, number>>;

export interface GuardInput {
  baseFloors: string;
  headFloors: string;
  changed: string[];
  prBody: string;
}

/**
 * Problems with the two files that define how strict the gates are. Coverage floors may only
 * rise. The Snug baseline may change only when the pull request body carries an approval line.
 * The approval line makes the edit conspicuous; it is not proof, because agents act as Chris.
 */
export function checkGuards(i: GuardInput): string[] {
  const problems: string[] = [];
  const base = JSON.parse(i.baseFloors) as Floors;
  const head = JSON.parse(i.headFloors) as Floors;
  for (const [pkg, metrics] of Object.entries(base)) {
    for (const [metric, was] of Object.entries(metrics)) {
      const now = head[pkg]?.[metric];
      if (now === undefined)
        problems.push(`coverage floor ${pkg} ${metric} was removed (was ${was})`);
      else if (now < was)
        problems.push(`coverage floor ${pkg} ${metric} was lowered from ${was} to ${now}`);
    }
  }
  if (i.changed.includes(BASELINE) && !APPROVAL.test(i.prBody)) {
    problems.push(
      `${BASELINE} changed, but the pull request body has no line "Snug-baseline-approved-by: cmhac"`,
    );
  }
  return problems;
}

export async function main(argv: string[], cwd = '.'): Promise<number> {
  const get = (f: string) => {
    const i = argv.indexOf(f);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const base = get('--base');
  const bodyFile = get('--pr-body');
  if (!base || !bodyFile) {
    console.error('Usage: pnpm gate ci-guards --base <ref> --pr-body <file>');
    return 2;
  }
  let prBody: string;
  try {
    prBody = readFileSync(bodyFile, 'utf8');
  } catch {
    prBody = '';
  }
  const mergeBase = execFileSync('git', ['merge-base', 'HEAD', base], {
    cwd,
    encoding: 'utf8',
  }).trim();
  const problems = checkGuards({
    baseFloors: execFileSync('git', ['show', `${mergeBase}:${FLOORS}`], { cwd, encoding: 'utf8' }),
    headFloors: readFileSync(`${cwd}/${FLOORS}`, 'utf8'),
    changed: changedSince(base, cwd),
    prBody,
  });
  if (problems.length === 0) return 0;
  console.error(
    formatFailure({
      check: `Protected quality files changed:\n  ${problems.join('\n  ')}`,
      reproduce: `pnpm gate ci-guards --base ${base} --pr-body <file with the PR description>`,
      fix: [
        'Raise coverage instead of lowering a floor: write the missing tests.',
        'Fix the layout problem instead of adding it to the Snug baseline.',
        'If Chris really wants the change, he adds the approval line to the pull request himself.',
      ],
      doNot: ['write the approval line yourself', 'edit the floors file to match lower coverage'],
    }),
  );
  return 1;
}
