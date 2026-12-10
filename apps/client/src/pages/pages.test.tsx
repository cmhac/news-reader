import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Home } from './Home';
import { Privacy } from './Privacy';

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/privacy" element={<Privacy />} />
      </Routes>
    </MemoryRouter>,
  );

describe('static pages', () => {
  it('homepage links to sign-in and the privacy policy', () => {
    at('/');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute(
      'href',
      '/privacy',
    );
  });
  it('privacy policy states what is read, stored and how to delete it', () => {
    at('/privacy');
    const text = document.body.textContent ?? '';
    expect(text).toMatch(/read-only access/);
    expect(text).toMatch(/Only\s+newsletters from senders you approve are stored/);
    expect(text).toMatch(/Remote images in newsletters stay hidden until you allow them/);
    expect(text).toMatch(/Disconnect Gmail/);
    expect(text).toMatch(/deletes the\s+stored credential/);
    expect(text).toMatch(/unverified app/);
  });
});
