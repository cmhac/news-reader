import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Article } from './Article';
import { Feed } from './Feed';
import { Settings } from './Settings';
import { SignIn } from './SignIn';

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/feed" element={<Feed />} />
        <Route path="/article/:id" element={<Article />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/sign-in" element={<SignIn />} />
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
  it('settings and sign-in render', () => {
    at('/settings');
    expect(screen.getByText('Settings will live here.')).toBeInTheDocument();
    at('/sign-in');
    expect(screen.getByText('Sign-in will live here.')).toBeInTheDocument();
  });
});
