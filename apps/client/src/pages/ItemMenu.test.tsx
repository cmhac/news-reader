import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FeedItemView } from '../feed/model';
import { ItemMenu } from './ItemMenu';

const item = (hidden = false): FeedItemView => ({
  id: 'n1',
  feedTime: '2026-12-10T18:00:00Z',
  url: 'https://example.com/a',
  sourceKey: 'source:o1',
  day: null,
  hidden,
  model: { kind: 'article', read: false, time: '1:00p', source: 'Outlet', headline: 'A headline' },
});

const props = () => ({
  onToggleRead: vi.fn(),
  onOpen: vi.fn(),
  onShare: vi.fn(),
  onToggleHidden: vi.fn(),
  onClose: vi.fn(),
});

describe('ItemMenu hide row (spec 043)', () => {
  it('offers Hide last and closes after it', () => {
    const p = props();
    render(<ItemMenu item={item()} {...p} />);
    const rows = screen.getAllByRole('button').filter((b) => b.classList.contains('nr-row'));
    expect(rows.map((r) => r.textContent)).toEqual([
      'Mark read',
      'Open in new tab',
      'Share',
      'Hide',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(p.onToggleHidden).toHaveBeenCalledTimes(1);
    expect(p.onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/the ⋯ button/)).toBeInTheDocument();
  });

  it('offers Unhide for a hidden item', () => {
    const p = props();
    render(<ItemMenu item={item(true)} {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Unhide' }));
    expect(p.onToggleHidden).toHaveBeenCalledTimes(1);
  });
});
