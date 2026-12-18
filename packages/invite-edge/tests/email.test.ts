import { describe, expect, it } from 'vitest';
import { day, invitationEmail, signInLink } from '../src/email.ts';
import { FROM, SUBJECT } from '../src/index.ts';

describe('invitation email', () => {
  it('links to sign-in with the address filled in and names the expiry day', () => {
    const email = invitationEmail('a+b@example.org', '2027-01-16T23:30:00Z', 'https://app.test/');
    expect(email.subject).toBe(SUBJECT);
    expect(email.text).toContain('https://app.test/sign-in?invite=a%2Bb%40example.org');
    expect(email.text).toContain('works until Jan 16, 2027');
    expect(email.html).toContain('href="https://app.test/sign-in?invite=a%2Bb%40example.org"');
    expect(email.html).toContain('<strong>a+b@example.org</strong>');
  });

  it('carries no sign-in link or code and escapes what it shows', () => {
    const email = invitationEmail('<x>@e.org', '2027-01-01T00:00:00Z', 'https://app.test');
    expect(email.html).toContain('&#60;x&#62;@e.org');
    expect(email.html).not.toMatch(/token|code=|access_token/i);
    expect(email.text).not.toMatch(/token|code=|access_token/i);
  });

  it('uses the app sender and UTC days', () => {
    expect(FROM).toBe('News reader <no-reply@news-reader.chrishacker.io>');
    expect(day('2027-03-01T00:30:00+02:00')).toBe('Feb 28, 2027');
    expect(signInLink('https://a.test//', 'x@y.z')).toBe('https://a.test/sign-in?invite=x%40y.z');
  });
});
