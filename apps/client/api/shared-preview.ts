import { handleSharedPreview } from '../src/sharedPreview/handler.js';

/** Spec 145: /shared/:token is routed here (vercel.json) so link previews see the newsletter's card. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? url.host;
  const out = await handleSharedPreview(
    { token: url.searchParams.get('token') ?? '', host },
    { fetch, env: process.env },
  );
  return new Response(out.body, { status: out.status, headers: out.headers });
}
