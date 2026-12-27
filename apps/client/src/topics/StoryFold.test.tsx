import type { FeedEntry } from '@news-reader/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { demoFeedApi, demoTopicsApi } from '../data/demoApi';
import { DEMO_STORY } from '../data/demoData';
import type { TopicsApi } from '../data/topicsApi';
import { foldLabel, StoryFold } from './StoryFold';

const NOW = new Date('2026-12-10T19:00:00Z');

function show(api: TopicsApi, others = 2) {
  const onOpen = vi.fn();
  const onMenu = vi.fn();
  const onOpenLetter = vi.fn();
  const view = render(
    <StoryFold
      api={api}
      groupId={DEMO_STORY}
      leadId="demo-news-4"
      others={others}
      onOpen={onOpen}
      onMenu={onMenu}
      onOpenLetter={onOpenLetter}
      now={() => NOW}
    />,
  );
  return { onOpen, onMenu, onOpenLetter, ...view };
}

describe('StoryFold (spec 113)', () => {
  it('names how many other outlets ran the story', () => {
    expect(foldLabel(1)).toBe('Same story from 1 more outlet');
    expect(foldLabel(3)).toBe('Same story from 3 more outlets');
    expect(foldLabel(2, 1)).toBe('Same story from 2 more outlets · 1 newsletter');
    expect(foldLabel(1, 2)).toBe('Same story from 1 more outlet · 2 newsletters');
  });

  it('opens to the other outlets, each opening like its card, with its own menu', async () => {
    const { onOpen, onMenu, onOpenLetter } = show(demoTopicsApi(demoFeedApi(NOW)));
    // The reader's own newsletter section on the story is named on the fold (FR-028).
    const toggle = await screen.findByRole('button', {
      name: 'Same story from 2 more outlets · 1 newsletter',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    const more = await screen.findAllByRole('button', { name: /^More actions for/ });
    expect(more).toHaveLength(2);
    fireEvent.click(more[0]!);
    expect(onMenu).toHaveBeenCalledWith(
      expect.objectContaining({ id: expect.stringMatching(/^demo-news-/) }),
      expect.objectContaining({ story_group_id: DEMO_STORY }),
    );
    fireEvent.click(document.querySelector('.nr-fold__row') as HTMLElement);
    expect(onOpen).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /^Money Stuff|A link inside the email/ }));
    expect(onOpenLetter).toHaveBeenCalledWith('demo-letter-1', 'A link inside the email');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('names the newsletters at once when it is drawn again (spec 137)', async () => {
    const api = demoTopicsApi(demoFeedApi(NOW));
    const name = 'Same story from 2 more outlets · 1 newsletter';
    const { unmount } = show(api);
    await screen.findByRole('button', { name });
    unmount();
    show(api);
    expect(screen.getByRole('button', { name })).toBeInTheDocument();
  });

  it('says when the other outlets could not load, and draws nothing for no others', async () => {
    const api = {
      storyItems: () => Promise.reject(new Error('down')),
      storyLetters: () => Promise.reject(new Error('down')),
    } as unknown as TopicsApi;
    const { unmount } = show(api);
    fireEvent.click(screen.getByRole('button', { name: /Same story/ }));
    expect(await screen.findByText('Couldn’t load the other outlets')).toBeInTheDocument();
    unmount();
    const { container } = show(api, 0);
    expect(container).toBeEmptyDOMElement();
  });

  it('ignores an answer that arrives after closing', async () => {
    let answer: (rows: FeedEntry[]) => void = () => undefined;
    let fail: (e: Error) => void = () => undefined;
    const calls: number[] = [];
    let letters: (rows: never[]) => void = () => undefined;
    const api = {
      storyLetters: () => new Promise<never[]>((resolve) => (letters = resolve)),
      storyItems: () =>
        new Promise<FeedEntry[]>((resolve, reject) => {
          calls.push(1);
          answer = resolve;
          fail = reject;
        }),
    } as unknown as TopicsApi;
    const { unmount } = show(api);
    const toggle = screen.getByRole('button', { name: /Same story/ });
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    answer([]);
    fail(new Error('late'));
    await Promise.resolve();
    expect(calls).toHaveLength(1);
    expect(screen.queryByText('Loading…')).toBeNull();
    unmount();
    letters([]);
    await Promise.resolve();
  });
});
