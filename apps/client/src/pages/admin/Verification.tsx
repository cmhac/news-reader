import type { Verification as Checked } from '../../data/bluesky';

/** Bluesky's blue check, drawn in ink in e-ink mode (admin.css). Decoration: the words say it. */
export function CheckMark() {
  return (
    <svg className="nr-admin-check" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <circle cx="12" cy="12" r="11" />
      <path d="M7 12.5l3.2 3.2L17 9" />
    </svg>
  );
}

/** Who granted the account's check, by name ("Bluesky", "The Boston Globe"). */
export const verifiedBy = (verification: Checked): string => {
  const names = verification.by.filter((b) => b.valid).map((b) => b.name);
  return names.length > 0 ? names.join(' and ') : 'Bluesky';
};

/**
 * What Bluesky says about an account (spec 106 FR-004): who verified it, a check that is no
 * longer valid, whether it verifies others, and the outlet already listing it. Nothing for an
 * account with none of these.
 */
export function Verification({
  verification,
  listedUnder,
}: {
  verification: Checked;
  listedUnder?: string | undefined;
}) {
  const valid = verification.status === 'valid';
  const invalid = verification.status === 'invalid';
  if (!valid && !invalid && !verification.trusted && !listedUnder) return null;
  return (
    <span className="nr-admin-verify">
      {valid ? (
        <span className="nr-admin-verify__check">
          <CheckMark />
          Verified by {verifiedBy(verification)}
        </span>
      ) : null}
      {invalid ? <span className="nr-admin-flag">⚠ Check no longer valid</span> : null}
      {verification.trusted ? (
        <span className="nr-admin-flag nr-admin-flag--plain">Trusted verifier</span>
      ) : null}
      {listedUnder ? (
        <span className="nr-admin-flag nr-admin-flag--plain">Listed under {listedUnder}</span>
      ) : null}
    </span>
  );
}
