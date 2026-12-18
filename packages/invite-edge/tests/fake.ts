/** A fake PostgREST and Resend for the handler tests. */
import type { Deps } from '../src/env.ts';

export interface Call {
  url: string;
  init: RequestInit | undefined;
  body: Record<string, unknown>;
}

export type Answer = Response | (() => Response) | Error;

export function json(status: number, body: unknown): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), { status });
}

/** Answers each URL suffix from `routes` in order; records every call. */
export function fakeDeps(routes: Record<string, Answer[]>, env: Partial<Deps['env']> = {}) {
  const calls: Call[] = [];
  const lines: string[] = [];
  const deps: Deps = {
    env: {
      supabaseUrl: 'https://proj.supabase.co',
      publishableKey: 'sb_publishable_test',
      resendKey: 're_test',
      appUrl: 'https://app.example.test',
      ...env,
    },
    fetch: (input, init) => {
      const url = String(input);
      calls.push({
        url,
        init,
        body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
      });
      const key = Object.keys(routes).find((suffix) => url.endsWith(suffix));
      const next = key === undefined ? undefined : routes[key]?.shift();
      if (next === undefined) return Promise.reject(new Error(`unexpected ${url}`));
      if (next instanceof Error) return Promise.reject(next);
      return Promise.resolve(typeof next === 'function' ? next() : next);
    },
    log: (line) => lines.push(line),
  };
  return { deps, calls, lines };
}
