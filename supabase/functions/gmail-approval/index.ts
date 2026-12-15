// Spec 089: the gmail-approval Edge Function. All logic lives in packages/gmail-edge (tested there);
// this file only reads the environment and serves. Deployed with `supabase functions deploy
// gmail-approval --use-api`, which bundles the package files from outside supabase/.
import { createHandler } from '../../../packages/gmail-edge/src/index.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): unknown;
};

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
    if (typeof keys.default === 'string' && keys.default !== '') return keys.default;
  } catch {
    // fall back to the legacy key below
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

Deno.serve(
  createHandler({
    env: {
      supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
      secretKey: secretKey(),
      googleClientId: Deno.env.get('GOOGLE_CLIENT_ID') ?? '',
      googleClientSecret: Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '',
      userAgent:
        Deno.env.get('POLLER_USER_AGENT') ??
        'NewsReaderBot/1.0 (+https://news-reader.chrishacker.io)',
    },
    fetch: (input, init) => fetch(input, init),
    log: (line) => console.log(line),
  }),
);
