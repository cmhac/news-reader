import { shellKind, type ShellKind } from './appLink';
import { touchOnly } from '../senders/gmailMessageLink';

/**
 * Whether this is a computer (spec 058 research R2, the spec 054 rule): the desktop app always,
 * a browser unless its screen is touch-only, and never the phone apps.
 */
export function onComputer(kind: ShellKind = shellKind(), touch: boolean = touchOnly()): boolean {
  if (kind === 'phone') return false;
  return kind === 'desktop' || !touch;
}
