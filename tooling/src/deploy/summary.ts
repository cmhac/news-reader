export type Status = 'applied' | 'up to date' | 'failed' | 'skipped' | 'preview';

export interface Result {
  automation: string;
  target: string;
  status: Status;
  details: string[];
  reason?: string;
  fix?: string;
}

/** Renders the block described in specs/017-auto-migrate-dev/contracts/run-summary.md. */
export function renderResult(r: Result, masked: string[]): string {
  const lines = [`### ${r.automation} (${r.target}): ${r.status}`];
  for (const d of r.details) lines.push(`- ${d}`);
  if (r.reason) lines.push(`- Reason: ${r.reason}`);
  if (r.status === 'failed' && r.fix) lines.push(`- Fix: ${r.fix}`);
  const text = lines.join('\n') + '\n';
  const leaked = masked.find((m) => m.length > 0 && text.includes(m));
  if (leaked !== undefined)
    throw new Error('a masked value reached the run summary; refusing to print it');
  return text;
}

export const failed = (
  automation: string,
  target: string,
  reason: string,
  fix: string,
  details: string[] = [],
): Result => ({ automation, target, status: 'failed', details, reason, fix });
export const skipped = (automation: string, target: string, reason: string): Result => ({
  automation,
  target,
  status: 'skipped',
  details: [],
  reason,
});
export const upToDate = (automation: string, target: string, details: string[] = []): Result => ({
  automation,
  target,
  status: 'up to date',
  details,
});
export const applied = (automation: string, target: string, details: string[]): Result => ({
  automation,
  target,
  status: 'applied',
  details,
});
export const previewed = (automation: string, target: string, details: string[]): Result => ({
  automation,
  target,
  status: 'preview',
  details,
});
