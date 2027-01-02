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
  queued: false,
  onToggleQueue: vi.fn(),
  onToggleRead: vi.fn(),
  onOpen: vi.fn(),
  onShare: vi.fn(),
  onToggleHidden: vi.fn(),
  onClose: vi.fn(),
});

describe('ItemMenu queue row (spec 149)', () => {
  it('comes first, takes the focus and closes the menu', () => {
    const p = props();
    const { rerender } = render(<ItemMenu item={item()} {...p} />);
    expect(rowsOf()[0]).toBe('Add to queue');
    const add = screen.getByRole('button', { name: 'Add to queue' });
    expect(add).toHaveFocus();
    fireEvent.click(add);
    expect(p.onToggleQueue).toHaveBeenCalledTimes(1);
    expect(p.onClose).toHaveBeenCalledTimes(1);
    rerender(<ItemMenu item={item()} {...p} queued />);
    expect(rowsOf()[0]).toBe('Remove from queue');
  });
});

describe('ItemMenu hide row (spec 043)', () => {
  it('offers Hide last and closes after it', () => {
    const p = props();
    render(<ItemMenu item={item()} {...p} />);
    const rows = screen.getAllByRole('button').filter((b) => b.classList.contains('nr-row'));
    expect(rows.map((r) => r.textContent)).toEqual([
      'Add to queue',
      'Mark read',
      'Open in new tab',
      'Share',
      'Hide',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(p.onToggleHidden).toHaveBeenCalledTimes(1);
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });

  it('offers Unhide for a hidden item', () => {
    const p = props();
    render(<ItemMenu item={item(true)} {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Unhide' }));
    expect(p.onToggleHidden).toHaveBeenCalledTimes(1);
  });
});

const letter = (): FeedItemView => ({
  ...item(),
  id: 'l1',
  sourceKey: 'sender:s1',
  model: { kind: 'newsletter', read: true, time: '1:00p', source: 'Platformer', headline: 'Issue' },
});
const rowsOf = () =>
  screen
    .getAllByRole('button')
    .filter((b) => b.classList.contains('nr-row'))
    .map((r) => r.textContent);

describe('ItemMenu newsletter rows (spec 057)', () => {
  it('news keeps its four rows, each with an ink icon', () => {
    render(<ItemMenu item={item()} {...props()} onStopFollowing={vi.fn()} shared />);
    expect(rowsOf()).toEqual(['Add to queue', 'Mark read', 'Open in new tab', 'Share', 'Hide']);
    for (const row of screen.getAllByRole('button').filter((b) => b.classList.contains('nr-row'))) {
      expect(row.querySelector('svg')).not.toBeNull();
    }
  });

  it('a newsletter adds Stop following last', () => {
    const p = { ...props(), onStopFollowing: vi.fn() };
    render(<ItemMenu item={letter()} {...p} />);
    expect(rowsOf()).toEqual([
      'Add to queue',
      'Mark unread',
      'Open',
      'Share',
      'Hide',
      'Stop following',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Stop following' }));
    expect(p.onStopFollowing).toHaveBeenCalledOnce();
    expect(p.onClose).toHaveBeenCalledOnce();
  });

  it('a shared newsletter offers Share public link and Stop sharing', () => {
    const p = { ...props(), onStopFollowing: vi.fn(), onStopSharing: vi.fn() };
    render(<ItemMenu item={letter()} {...p} shared />);
    expect(rowsOf()).toEqual([
      'Add to queue',
      'Mark unread',
      'Open',
      'Share public link',
      'Stop sharing',
      'Hide',
      'Stop following',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }));
    expect(p.onStopSharing).toHaveBeenCalledOnce();
  });

  it('no Stop following without a known sender', () => {
    render(<ItemMenu item={letter()} {...props()} />);
    expect(rowsOf()).not.toContain('Stop following');
  });
});

describe('ItemMenu Save row (spec 100)', () => {
  it('a newsletter offers Save after Open, with the bookmark', () => {
    const p = { ...props(), onToggleSaved: vi.fn() };
    render(<ItemMenu item={letter()} {...p} />);
    expect(rowsOf()).toEqual(['Add to queue', 'Mark unread', 'Open', 'Save', 'Share', 'Hide']);
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save.querySelector('[data-icon="bookmark"]')).not.toBeNull();
    fireEvent.click(save);
    expect(p.onToggleSaved).toHaveBeenCalledOnce();
    expect(p.onClose).toHaveBeenCalledOnce();
  });

  it('a saved newsletter offers Unsave', () => {
    render(<ItemMenu item={letter()} {...props()} onToggleSaved={vi.fn()} saved />);
    const unsave = screen.getByRole('button', { name: 'Unsave' });
    expect(unsave.querySelector('[data-icon="unsave"]')).not.toBeNull();
  });

  it('news offers Save and Unsave too (spec 108)', () => {
    const p = { ...props(), onToggleSaved: vi.fn() };
    const { unmount } = render(<ItemMenu item={item()} {...p} />);
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save.querySelector('[data-icon="bookmark"]')).not.toBeNull();
    fireEvent.click(save);
    expect(p.onToggleSaved).toHaveBeenCalledOnce();
    unmount();
    render(<ItemMenu item={item()} {...props()} onToggleSaved={vi.fn()} saved />);
    expect(screen.getByRole('button', { name: 'Unsave' })).toBeInTheDocument();
  });

  it('a screen that passes no save action shows no Save row', () => {
    render(<ItemMenu item={item()} {...props()} />);
    expect(rowsOf()).not.toContain('Save');
  });

  it('leaves Hide out when the screen has no hiding (the Saved page)', () => {
    const rest = { ...props(), onToggleHidden: undefined };
    render(<ItemMenu item={letter()} {...rest} onToggleSaved={vi.fn()} saved />);
    expect(rowsOf()).toEqual(['Add to queue', 'Mark unread', 'Open', 'Unsave', 'Share']);
  });
});

describe('ItemMenu topic rows (spec 113)', () => {
  it('offers Wrong topic… and Not the same story only when given, and closes after each', () => {
    const p = props();
    const onWrongTopic = vi.fn();
    const onNotSameStory = vi.fn();
    const { rerender } = render(<ItemMenu item={item()} {...p} />);
    expect(screen.queryByRole('button', { name: 'Wrong topic…' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Not the same story' })).toBeNull();
    rerender(
      <ItemMenu item={item()} {...p} onWrongTopic={onWrongTopic} onNotSameStory={onNotSameStory} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Wrong topic…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Not the same story' }));
    expect(onWrongTopic).toHaveBeenCalledTimes(1);
    expect(onNotSameStory).toHaveBeenCalledTimes(1);
    expect(p.onClose).toHaveBeenCalledTimes(2);
  });
});
