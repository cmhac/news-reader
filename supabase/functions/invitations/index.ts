// Spec 096: the invitations Edge Function. All logic lives in packages/invite-edge (tested there);
// this file only reads the environment and serves. Deployed with `supabase functions deploy
// invitations --use-api`, which bundles the package files from outside supabase/.
import { createHandler } from '../../../packages/invite-edge/src/index.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): unknown;
};

function publishableKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}') as Record<
      string,
      string
    >;
    if (typeof keys.default === 'string' && keys.default !== '') return keys.default;
  } catch {
    // fall back to the legacy key below
  }
  return Deno.env.get('SUPABASE_ANON_KEY') ?? '';
}

Deno.serve(
  createHandler({
    env: {
      supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
      publishableKey: publishableKey(),
      resendKey: Deno.env.get('RESEND_API_KEY') ?? '',
      appUrl: Deno.env.get('APP_URL') ?? 'https://news-reader-dev.vercel.app',
    },
    fetch: (input, init) => fetch(input, init),
    log: (line) => console.log(line),
  }),
);
