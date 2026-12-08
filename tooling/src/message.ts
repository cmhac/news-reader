export interface GateFailure {
  check: string;
  reproduce: string;
  fix: string[];
  doNot?: string[];
}

export const STANDARD_DO_NOT = [
  'use --no-verify or turn Lefthook off',
  'skip, disable, quarantine or weaken a test',
  'edit the layout baseline to make Snug pass',
  'hide a layout problem with overflow: hidden or by deleting elements',
  'lower a coverage floor',
];

export function formatFailure(f: GateFailure): string {
  if (!f.reproduce.trim()) throw new Error('GateFailure.reproduce must not be empty');
  if (f.fix.length === 0) throw new Error('GateFailure.fix must not be empty');
  const fix = f.fix.map((s, i) => `  ${i + 1}. ${s}`).join('\n');
  const doNot = [...STANDARD_DO_NOT, ...(f.doNot ?? [])].map((s) => `  - ${s}`).join('\n');
  return [
    `FAILED: ${f.check}`,
    '',
    `Reproduce:\n  ${f.reproduce}`,
    '',
    `Fix:\n${fix}`,
    '',
    `Do not:\n${doNot}`,
    '',
    'If this check looks wrong, stop and ask Chris. Do not work around it.',
  ].join('\n');
}
