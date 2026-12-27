import { fireEvent, screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, renderAt } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { Sources } from './Sources';

// Spec 038: newsletters first (#68), logos on rows (#49), type-coloured counts (FR-007, FR-017a).
describe('Sources rows', () => {
  const routes = <Route path="/sources/*" element={<Sources />} />;

  it('groups a search into newsletters and outlets, each with its type colour', async () => {
    renderAt({ path: '/sources', routes });
    await screen.findByRole('button', { name: /^Chicago Tribune/ });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search sources' }), {
      target: { value: 'a' },
    });
    const outlets = screen.getByRole('heading', { name: 'News outlets' });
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

  it('colours newsletter counts, shows no zero count and gives outlets none (spec 059)', async () => {
    const feed = demoFeedApi(NOW);
    const own = { kind: 'sender', id: 'demo-sender-1' } as const;
    for (const e of [...(await feed.pinned(own)), ...(await feed.page(own)).entries]) {
      await feed.setRead(e.id, true);
    }
    const { container } = renderAt({ path: '/sources', routes, feed });
    const chicago = await screen.findByRole('button', { name: /^Chicago Tribune/ });
    expect(within(chicago).queryByText(/unread/)).toBeNull();
    expect(container.querySelector('.nr-count--some')).toHaveClass('nr-count--newsletter');
    expect(screen.queryByText(/^0 unread$/)).toBeNull();
  });
});
