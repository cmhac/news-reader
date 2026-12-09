/** Stand-in for a publisher's own page: styled by the publisher, not by the design system. */
export function ArticlePage({
  headline = 'The long afternoon of the county fair, in one parking lot',
}: {
  headline?: string;
}) {
  return (
    <div style={{ background: '#fff', color: '#1c1c1c', fontFamily: 'Georgia, serif' }}>
      <div
        style={{
          textAlign: 'center',
          padding: '12px 0',
          borderBottom: '1px solid #ddd',
          letterSpacing: '.18em',
          fontWeight: 700,
        }}
      >
        THE ATLANTIC
      </div>
      <div
        role="img"
        aria-label="Photo"
        style={{ width: '100%', aspectRatio: '16 / 10', background: '#d4d4d4' }}
      />
      <div style={{ padding: '18px 16px 24px' }}>
        <h2 style={{ font: '700 28px/1.15 Georgia, serif', margin: 0 }}>{headline}</h2>
        <p style={{ font: '400 14px/20px Arial, sans-serif', color: '#595959' }}>
          By Sample Author · December 8, 2026
        </p>
        <p style={{ font: '400 17px/1.6 Georgia, serif' }}>
          Sample text, shown exactly as the publisher sets it. The trucks arrive before the rides
          do, and they leave in the order they came.
        </p>
      </div>
    </div>
  );
}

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
        , opens in this same frame.
      </p>
    </div>
  );
}
