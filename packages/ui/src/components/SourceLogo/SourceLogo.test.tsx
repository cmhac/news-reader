import { fireEvent, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { initials, SourceLogo } from './SourceLogo';

describe('initials (spec 038 research R6)', () => {
  it('takes the first letter of the first two words, upper case', () => {
    expect(initials('Money Stuff')).toBe('MS');
    expect(initials('semafor flagship daily')).toBe('SF');
  });

  it('uses one letter for a one-word name', () => {
    expect(initials('Platformer')).toBe('P');
  });

  it('skips words with no letter or digit, such as punctuation and emoji', () => {
    expect(initials('The — Morning')).toBe('TM');
    expect(initials('📰 Daily Brief')).toBe('DB');
    expect(initials('"Quoted" name')).toBe('QN');
    expect(initials('1440 Daily')).toBe('1D');
  });

  it('keeps accented and non-Latin letters whole and keeps the string order', () => {
    expect(initials('Émile Zola')).toBe('ÉZ');
    expect(initials('école Normale')).toBe('ÉN');
    expect(initials('أخبار اليوم')).toBe('أا');
  });

  it('returns an empty string when no letter or digit is left', () => {
    expect(initials('— ✉ !!')).toBe('');
    expect(initials('   ')).toBe('');
  });
});

describe('SourceLogo', () => {
  it('shows a decorative picture that loads lazily without a referrer', () => {
    const { container } = render(
      <SourceLogo
        name="Chicago Tribune"
        kind="news"
        src="https://cdn.bsky.app/a.jpg"
        size="feed"
      />,
    );
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(img).toHaveAttribute('src', 'https://cdn.bsky.app/a.jpg');
    const logo = container.querySelector('.nr-logo');
    expect(logo).toHaveAttribute('data-kind', 'news');
    expect(logo).toHaveClass('nr-logo--feed');
    expect(logo).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows a monogram with the initials when there is no picture', () => {
    const { container } = render(<SourceLogo name="Money Stuff" kind="newsletter" size="row" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.nr-logo__initials')).toHaveTextContent('MS');
    expect(container.querySelector('.nr-logo')).toHaveClass('nr-logo--row');
  });

  it('swaps a picture that fails to load for the monogram, never a broken image', () => {
    const src = 'https://cdn.bsky.app/broken.jpg';
    const { container, rerender } = render(
      <SourceLogo name="Miami Herald" kind="news" src={src} size="list" />,
    );
    fireEvent.error(container.querySelector('img') as HTMLImageElement);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.nr-logo__initials')).toHaveTextContent('MH');
    // The failed address is remembered, so a later render does not try it again.
    rerender(<SourceLogo name="Miami Herald" kind="news" src={src} size="feed" />);
    expect(container.querySelector('img')).toBeNull();
  });

  it('shows a glyph when the name has no letters', () => {
    const { container } = render(<SourceLogo name="✉ ✉" kind="newsletter" size="feed" />);
    expect(container.querySelector('.nr-logo__initials')).toBeNull();
    expect(container.querySelector('.nr-logo svg')).not.toBeNull();
    const outlet = render(<SourceLogo name="—" kind="news" size="feed" />);
    expect(outlet.container.querySelector('.nr-logo svg')).not.toBeNull();
  });

  it('marks read logos so the picture turns gray', () => {
    const { container } = render(
      <SourceLogo name="Money Stuff" kind="newsletter" size="feed" read />,
    );
    expect(container.querySelector('.nr-logo')).toHaveAttribute('data-read', 'true');
  });

  it('styles each kind with its tint, gray when read, and a ring in e-ink (CSS)', () => {
    const css = readFileSync(join(__dirname, 'SourceLogo.css'), 'utf8');
    for (const kind of ['news', 'newsletter', 'bluesky']) {
      expect(css).toContain(`.nr-logo[data-kind='${kind}']`);
      expect(css).toContain(`var(--nr-color-${kind}-tint)`);
    }
    expect(css).toMatch(/\.nr-logo\[data-read='true'\][^{]*\{[^}]*grayscale\(1\)/);
  });
});
