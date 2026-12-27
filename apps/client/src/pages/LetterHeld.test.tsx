import { act, fireEvent, screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, renderAt } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import type { FeedApi } from '../data/feedApi';
import { setWide } from '../test-setup';
import { FeedScreen } from './Feed';

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const bar = () => document.querySelector('.nr-frame__sender, .nr-letter__sender')?.textContent;
/** The next check finds the list without the newsletter, as when it was folded under another. */
let dropped = false;
const leave = () =>
  act(async () => {
    dropped = true;
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(100);
  });

/** A read newsletter in the dated list, which the list then drops. */
async function openListed() {
  const demo = demoFeedApi(NOW);
  const found = (await demo.entry('demo-letter-1'))!;
  const old = new Date(NOW.getTime() - 9 * 86_400_000).toISOString();
  const letter = { ...found, is_read: true, feed_time: old, rank_time: old };
  const newer = (await demo.page({ kind: 'all' })).entries
    .filter((e) => e.source_kind !== 'newsletter')
    .map((e) => ({ ...e, feed_time: NOW.toISOString(), rank_time: NOW.toISOString() }));
  const feed: FeedApi = {
    ...demo,
    page: async () => ({ entries: dropped ? newer : [...newer, letter], hasMore: false }),
    pinned: async () => [],
  };
  const setRead = vi.spyOn(feed, 'setRead');
  const setSaved = vi.spyOn(feed, 'setSaved');
  renderAt({ path: '/feed', routes, feed });
  await screen.findAllByRole('article');
  fireEvent.click(screen.getAllByRole('button', { name: new RegExp(letter.item.title) })[0]!);
  await screen.findByTitle(/^Newsletter:/);
  return { letter, setRead, setSaved };
}

const menu = async (item: string) => {
  fireEvent.click(document.querySelector('.nr-frame .nr-action-menu__button')!);
  return screen.findByRole('menuitem', { name: item });
};

beforeEach(() => {
  dropped = false;
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('an open newsletter the list has dropped (spec 127)', () => {
  it('phone: keeps the name, subject, date and the same frame', async () => {
    const { letter } = await openListed();
    expect(bar()).toBe(letter.source_name);
    const title = `Newsletter: ${letter.item.title}`;
    // The frame is replaced once, when the picture check ends (spec 081); jsdom loads no
    // pictures, so that is at its 8 s limit.
    await act(async () => vi.advanceTimersByTimeAsync(9_000));
    expect(screen.getByTitle(title).getAttribute('srcdoc')).not.toContain('Image hidden');
    const frame = screen.getByTitle(title);
    await leave();
    expect(bar()).toBe(letter.source_name);
    expect(screen.getByTitle(title)).toBe(frame);
    expect(frame.getAttribute('srcdoc')).toContain('nr-letter-head__date');
  });

  it('desktop: keeps the name, subject and date', async () => {
    setWide(true);
    const { letter } = await openListed();
    const date = document.querySelector('.nr-letter__date')!.textContent;
    await leave();
    expect(bar()).toBe(letter.source_name);
    expect(document.querySelector('.nr-letter__subject')).toHaveTextContent(letter.item.title);
    expect(document.querySelector('.nr-letter__date')!.textContent).toBe(date);
  });

  it('marks it unread and read again, and saves it', async () => {
    const { letter, setRead, setSaved } = await openListed();
    await leave();
    fireEvent.click(await menu('Mark unread'));
    expect(setRead).toHaveBeenLastCalledWith(letter.id, false);
    fireEvent.click(await menu('Mark read'));
    expect(setRead).toHaveBeenLastCalledWith(letter.id, true);
    const save = screen.getByRole('button', { name: 'Save' });
    fireEvent.click(save);
    expect(setSaved).toHaveBeenLastCalledWith(letter.id, true);
    expect(save).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps Wrong topic… in the menu', async () => {
    await openListed();
    fireEvent.click(document.querySelector('.nr-frame .nr-action-menu__button')!);
    const before = screen.queryByRole('menuitem', { name: 'Wrong topic…' });
    expect(before).not.toBeNull();
    await leave();
    expect(screen.getByRole('menuitem', { name: 'Wrong topic…' })).toBeInTheDocument();
  });
});
