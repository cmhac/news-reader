export interface Target {
  name: string;
  projectRef: string;
  /** The shared connection pooler host (IPv4), from the dashboard's Connect panel; public, not a secret. */
  poolerHost: string;
  /** The scoped Supabase access token for this environment. */
  accessTokenSecret: string;
  /** Optional: only used when token-only database access is not available. */
  dbPasswordSecret: string;
  googleIdSecret: string;
  googleSecretSecret: string;
  /** Spec 096: the Resend sending key for invitation emails. */
  resendSecret: string;
  /** The app's address, for links in invitation emails; public, not a secret. */
  appUrl: string;
}

/** The only place a target's identifiers and secret names live. Prod arrives in phase 4. */
const TARGETS: Record<string, Target> = {
  dev: {
    name: 'dev',
    // An identifier, not a secret: the dev project news-reader-dev.
    projectRef: 'qsbqhqliqrcvonscupyd',
    poolerHost: 'aws-2-us-east-1.pooler.supabase.com',
    accessTokenSecret: 'SUPABASE_ACCESS_TOKEN_DEV',
    dbPasswordSecret: 'SUPABASE_DB_PASSWORD_DEV',
    googleIdSecret: 'GOOGLE_OAUTH_CLIENT_ID_DEV',
    googleSecretSecret: 'GOOGLE_OAUTH_CLIENT_SECRET_DEV',
    resendSecret: 'RESEND_API_KEY_DEV',
    appUrl: 'https://news-reader-dev.vercel.app',
  },
};

export function target(name: string): Target {
  const t = TARGETS[name];
  if (!t) {
    throw new Error(
      `target "${name}" is not supported: this feature only deploys dev (prod arrives in phase 4)`,
    );
  }
  return t;
}

/** Names from `needed` that are not set (or empty) in `env`. */
export function missingSecrets(
  env: Record<string, string | undefined>,
  needed: string[],
): string[] {
  return needed.filter((n) => !env[n]);
}
