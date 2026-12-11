/** Stand-in for a newsletter's own HTML: styled by the sender, not by the design system. */
export function NewsletterPage({
  headline = 'Why every app wants to be your inbox',
  linkText = 'read the full thread',
}: {
  headline?: string;
  linkText?: string;
}) {
  return (
    <div
      style={{
        background: '#fff',
        color: '#222',
        fontFamily: 'Arial, Helvetica, sans-serif',
        padding: '20px 16px 24px',
      }}
    >
      <div style={{ font: '700 15px/20px Arial, sans-serif' }}>Platformer</div>
      <div style={{ font: '400 13px/18px Arial, sans-serif', color: '#595959' }}>
        December 8, 2026
      </div>
      <h2 style={{ font: '700 25px/1.2 Arial, sans-serif', margin: '14px 0 0' }}>{headline}</h2>
      <p style={{ font: '400 16px/1.55 Arial, sans-serif' }}>
        Sample newsletter text, rendered from the email’s HTML after scripts and trackers are
        removed. A link inside the email,{' '}
        <a href="#thread" style={{ color: '#1a56c4' }}>
          {linkText}
        </a>
        , opens in your browser.
      </p>
    </div>
  );
}
