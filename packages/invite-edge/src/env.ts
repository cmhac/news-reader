/** What the invitations function needs from its environment, and the calls it makes out. */

export interface Env {
  supabaseUrl: string;
  /** The project's publishable (anon) key: the function calls the database as the signed-in admin. */
  publishableKey: string;
  /** Resend API key; empty means sending is unavailable. */
  resendKey: string;
  /** The app's address, for the email's button, without a trailing slash. */
  appUrl: string;
}

export interface Deps {
  env: Env;
  fetch: typeof fetch;
  log: (line: string) => void;
}
