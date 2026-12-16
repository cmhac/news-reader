import type { FirstPassProgress } from '../../gmail/firstPass/runFirstPass';

/** "Dec 3": the day the first pass reached, in the reader's own time. */
export const dayOf = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface ProgressText {
  title: string;
  detail: string | null;
}

/** The first pass in words (spec 062 research R6). */
export function progressText(progress: FirstPassProgress): ProgressText {
  if (progress.status === 'failed') {
    return {
      title: 'Couldn’t check Gmail right now',
      detail:
        'New senders will appear under Review newsletters as the background check finds them.',
    };
  }
  const back = progress.backTo ? `, back to ${dayOf(progress.backTo)}` : '';
  const senders = plural(progress.senders, 'sender', 'senders');
  if (progress.status === 'running') {
    return {
      title: 'Checking your newest mail…',
      detail:
        progress.checked > 0
          ? `Checked ${plural(progress.checked, 'email', 'emails')}${back} · ${senders} so far`
          : null,
    };
  }
  return {
    title: progress.backTo
      ? `Checked back to ${dayOf(progress.backTo)}`
      : 'Checked your newest mail',
    detail: `${plural(progress.checked, 'email', 'emails')} · ${senders} found. The rest of your last 30 days is checked in the background.`,
  };
}
