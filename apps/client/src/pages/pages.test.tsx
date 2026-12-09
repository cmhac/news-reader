import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Article } from './Article';
import { Feed } from './Feed';
import { Home } from './Home';
import { Privacy } from './Privacy';
import { Settings } from './Settings';

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/feed" element={<Feed />} />
        <Route path="/article/:id" element={<Article />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/" element={<Home />} />
        <Route path="/privacy" element={<Privacy />} />
      </Routes>
    </MemoryRouter>,
  );

describe('placeholder pages', () => {
  it('feed lists items newest first', () => {
    at('/feed');
    const links = screen.getAllByRole('link').map((l) => l.textContent);
    expect(links).toEqual([
      'Placeholder story one',
      'Placeholder story two',
      'Placeholder story three',
    ]);
  });
  it('article shows an item and links out to the publisher', () => {
    at('/article/2');
    expect(screen.getByRole('heading', { name: 'Placeholder story two' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open at the publisher/ })).toHaveAttribute(
      'href',
      'https://example.com/2',
    );
  });
  it('article says when the item is missing', () => {
    at('/article/zzz');
    expect(screen.getByText('Article not found.')).toBeInTheDocument();
  });
  it('settings renders', () => {
    at('/settings');
    expect(screen.getByText('Settings will live here.')).toBeInTheDocument();
  });
});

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
