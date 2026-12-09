import { spawnSync } from 'node:child_process';

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}
export type Run = (cmd: string, args: string[], env?: Record<string, string>) => RunResult;
export type Http = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{ status: number; text: string }>;

/** Everything a deploy automation touches, injected so tests never reach the network. */
export interface Ctx {
  run: Run;
  http: Http;
  env: Record<string, string | undefined>;
  /** Values that must never be printed; filled by `mask`. */
  masked: string[];
  /** Emits a GitHub Actions mask for the value (no-op outside Actions). */
  emitMask: (value: string) => void;
}

/** A thrown value as text. */
export const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export function mask(ctx: Ctx, value: string | undefined): void {
  if (value && !ctx.masked.includes(value)) {
    ctx.masked.push(value);
    ctx.emitMask(value);
  }
}

/** Replaces every masked value in `text`. */
export function redact(text: string, masked: string[]): string {
  return masked.filter((m) => m.length > 0).reduce((acc, m) => acc.split(m).join('***'), text);
}

/** Output of a tool, redacted, trimmed to a few lines. */
export function tail(ctx: Ctx, r: RunResult, lines = 8): string {
  return redact(`${r.stdout}\n${r.stderr}`, ctx.masked)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(-lines)
    .join(' | ');
}

/* v8 ignore start */
export function realContext(): Ctx {
  const masked: string[] = [];
  return {
    masked,
    env: process.env,
    emitMask: (v) => process.stdout.write(`::add-mask::${v}\n`),
    run: (cmd, args, env) => {
      const r = spawnSync(cmd, args, {
        encoding: 'utf8',
        env: { ...process.env, ...env },
        maxBuffer: 64 * 1024 * 1024,
      });
      return {
        code: r.status ?? 1,
        stdout: r.stdout ?? '',
        stderr: r.stderr ?? String(r.error ?? ''),
      };
    },
    http: async (url, init) => {
      const res = await fetch(url, init);
      return { status: res.status, text: await res.text() };
    },
  };
}
/* v8 ignore stop */
