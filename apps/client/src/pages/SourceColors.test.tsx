import { fireEvent, screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, renderAt } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { FeedScreen } from './Feed';
import { Sources } from './Sources';

// Spec 038: newsletters first (#68), logos on rows (#49), type-coloured counts (FR-007, FR-017a).
describe('Sources rows', () => {
  const routes = <Route path="/sources/*" element={<Sources />} />;

  it('lists Your newsletters above News outlets', async () => {
    renderAt({ path: '/sources', routes });
    const outlets = await screen.findByRole('heading', { name: 'News outlets' });
    const letters = screen.getByRole('heading', { name: 'Your newsletters' });
    expect(
      letters.compareDocumentPosition(outlets) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(letters).toHaveClass('nr-label--newsletter');
    expect(outlets).toHaveClass('nr-label--news');
  });

  it('shows outlet pictures, initials without one, and newsletter monograms', async () => {
    const { container } = renderAt({ path: '/sources', routes });
    const chicago = await screen.findByRole('button', { name: /^Chicago Tribune/ });
    expect(chicago.querySelector('.nr-logo img')).toHaveAttribute('src', '/demo/logo-1.svg');
    expect(chicago.querySelector('.nr-logo')).toHaveAttribute('data-kind', 'news');
    const post = screen.getByRole('button', { name: /^The Washington Post/ });
    expect(post.querySelector('.nr-logo__initials')).toHaveTextContent('TW');
    const money = screen.getByRole('button', { name: /^Money Stuff/ });
    expect(money.querySelector('.nr-logo')).toHaveAttribute('data-kind', 'newsletter');
    expect(money.querySelector('.nr-logo__initials')).toHaveTextContent('MS');
    expect(container.querySelectorAll('.nr-logo img[alt=""]').length).toBeGreaterThan(0);
  });

  it('colours newsletter counts, leaves zero counts plain and gives outlets none (spec 059)', async () => {
    const feed = demoFeedApi(NOW);
    const own = { kind: 'sender', id: 'demo-sender-1' } as const;
    for (const e of [...(await feed.pinned(own)), ...(await feed.page(own)).entries]) {
      await feed.setRead(e.id, true);
    }
    renderAt({ path: '/sources', routes, feed });
    const chicago = await screen.findByRole('button', { name: /^Chicago Tribune/ });
    expect(within(chicago).queryByText(/unread/)).toBeNull();
    expect(chicago.querySelector('.nr-count')).toBeNull();
    const letters = screen.getByRole('heading', { name: 'Your newsletters' }).closest('section')!;
    const some = letters.querySelector('.nr-count--some');
    expect(some).toHaveClass('nr-count--newsletter');
    for (const zero of within(letters.parentElement!).getAllByText(/^0 unread$/)) {
      expect(zero).not.toHaveClass('nr-count--some');
    }
  });
});

describe('feed filter list', () => {
  const routes = <Route path="/feed/*" element={<FeedScreen />} />;

  it('lists newsletters first, each with its logo and a type-coloured count', async () => {
    renderAt({ path: '/feed', routes });
    await screen.findAllByRole('article');
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    const options = within(screen.getByRole('listbox')).getAllByRole('option');
    expect(options[0]).toHaveTextContent('All sources');
    expect(options[0]?.querySelector('.nr-logo')).toBeNull();
    const kinds = options
      .slice(1)
      .map((o) => o.querySelector('.nr-logo')?.getAttribute('data-kind'));
    const firstNews = kinds.indexOf('news');
    expect(kinds.slice(0, firstNews).every((k) => k === 'newsletter')).toBe(true);
    expect(kinds.slice(firstNews).every((k) => k === 'news')).toBe(true);
    expect(firstNews).toBeGreaterThan(0);
    for (const option of options.slice(1)) {
      expect(option.querySelector('.nr-logo')).toHaveClass('nr-logo--list');
      const kind = option.querySelector('.nr-logo')?.getAttribute('data-kind');
      const count = option.querySelector('.nr-count--some');
      if (kind === 'news') expect(option.querySelector('.nr-count')).toBeNull();
      if (count) expect(count).toHaveClass(`nr-count--${kind}`);
    }
  });
});
