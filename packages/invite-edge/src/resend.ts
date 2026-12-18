/** Sends one email through Resend's API (https://resend.com/docs/api-reference/emails/send-email). */

import { type Email, FROM } from './email.ts';
import type { Deps } from './env.ts';

export type Sent = 'sent' | 'limit' | 'unavailable';

export async function send(to: string, email: Email, key: string, deps: Deps): Promise<Sent> {
  if (deps.env.resendKey === '') return 'unavailable';
  let response: Response;
  try {
    response = await deps.fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${deps.env.resendKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({ from: FROM, to: [to], ...email }),
    });
  } catch {
    return 'unavailable';
  }
  if (response.status >= 200 && response.status < 300) return 'sent';
  return response.status === 429 ? 'limit' : 'unavailable';
}
