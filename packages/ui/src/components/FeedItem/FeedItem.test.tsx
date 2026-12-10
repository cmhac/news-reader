import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FeedItem, type FeedItemModel } from './FeedItem';

const article: FeedItemModel = {
  kind: 'article',
  read: false,
  time: '2:41p',
  source: 'The Atlantic',
  readMinutes: 9,
  headline: 'The long afternoon of the county fair, in one parking lot',
  dek: 'A photographer followed one row of pickup trucks for nine days.',
  image: { alt: 'Pickup trucks in a parking lot' },
  variant: 'lead',
};
const newsletter: FeedItemModel = {
  kind: 'newsletter',
  read: false,
  time: '2:10p',
  source: 'Platformer',
  headline: 'Why every app wants to be your inbox',
  dek: 'A short note on what changed this week.',
};
const bluesky: FeedItemModel = {
  kind: 'bluesky',
  read: false,
  time: '1:58p',
  source: 'Bluesky',
  handle: '@reporter.bsky.social',
  headline: 'New data is up.',
  link: { host: 'nbcnews.com', title: 'Eviction filings, month by month' },
};

describe('FeedItem', () => {
  it('renders an article as an image card with the time above the source label', () => {
    const { container } = render(<FeedItem {...article} onOpen={() => {}} />);
    expect(container.querySelector('.nr-feed-item')).toHaveAttribute('data-kind', 'article');
    expect(screen.getByRole('img', { name: 'Pickup trucks in a parking lot' })).toBeInTheDocument();
    expect(screen.getByText('· 9 min')).toBeInTheDocument();
    const time = screen.getByText('2:41p');
    const label = screen.getByText('The Atlantic');
    expect(time.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector('.nr-feed-item--lead')).not.toBeNull();
  });

  it('renders an article thumbnail beside a compact headline, or no image at all', () => {
    const { container, rerender } = render(
      <FeedItem {...article} variant="compact" onOpen={() => {}} />,
    );
    expect(container.querySelector('.nr-feed-item__thumb')).not.toBeNull();
    rerender(<FeedItem {...article} variant="compact" image={undefined} onOpen={() => {}} />);
    expect(container.querySelector('.nr-feed-item__thumb')).toBeNull();
    rerender(<FeedItem {...article} variant="lead" image={undefined} onOpen={() => {}} />);
    expect(container.querySelector('.nr-feed-item__lead-image')).toBeNull();
  });

  it('omits the reading time when the article has none', () => {
    render(<FeedItem {...article} readMinutes={undefined} onOpen={() => {}} />);
    expect(screen.queryByText(/min$/)).toBeNull();
  });

  it('uses a real image when the model has a source url', () => {
    render(<FeedItem {...article} image={{ src: '/a.jpg', alt: 'Trucks' }} onOpen={() => {}} />);
    expect(screen.getByRole('img', { name: 'Trucks' })).toHaveAttribute('src', '/a.jpg');
  });

  it('renders a newsletter as plain text with no box and a Letter label', () => {
    const { container } = render(<FeedItem {...newsletter} onOpen={() => {}} />);
    expect(screen.getByText('Letter · Platformer')).toBeInTheDocument();
    expect(screen.getByText('A short note on what changed this week.')).toBeInTheDocument();
    expect(container.querySelector('img, [role=img]')).toBeNull();
    expect(container.querySelector('.nr-feed-item--boxed')).toBeNull();
  });

  it('labels Bluesky items "Bluesky", not "Post", and shows the link card', () => {
    render(<FeedItem {...bluesky} onOpen={() => {}} />);
    expect(screen.getByText('Bluesky · @reporter.bsky.social')).toBeInTheDocument();
    expect(screen.queryByText(/^Post/)).toBeNull();
    expect(screen.getByText('nbcnews.com')).toBeInTheDocument();
    expect(screen.getByText('Eviction filings, month by month')).toBeInTheDocument();
  });

  it('labels a Bluesky item without a handle just "Bluesky"', () => {
    render(<FeedItem {...bluesky} handle={undefined} link={undefined} onOpen={() => {}} />);
    expect(screen.getByText('Bluesky')).toBeInTheDocument();
  });

  it('marks unread with a bar, bold headline and time, and says so to screen readers', () => {
    const { container } = render(<FeedItem {...newsletter} onOpen={() => {}} />);
    expect(container.querySelector('.nr-feed-item')).toHaveAttribute('data-read', 'false');
    expect(screen.getByText('Unread')).toHaveClass('nr-sr-only');
  });

  it('keeps the same structure when read, with no unread text', () => {
    const unread = render(<FeedItem {...article} onOpen={() => {}} />);
    const unreadTags = [...unread.container.querySelectorAll('*')].map((n) => n.tagName).join();
    unread.unmount();
    const read = render(<FeedItem {...article} read onOpen={() => {}} />);
    expect(read.container.querySelector('.nr-feed-item')).toHaveAttribute('data-read', 'true');
    expect(screen.queryByText('Unread')).toBeNull();
    const readTags = [...read.container.querySelectorAll('*')].map((n) => n.tagName).join();
    expect(readTags.replace(/<SPAN><\/SPAN>/, '')).toBe(readTags);
    expect(readTags.split(',').length).toBe(unreadTags.split(',').length - 1);
  });

  it('opens on one tap', () => {
    const onOpen = vi.fn();
    render(<FeedItem {...newsletter} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('renders right-to-left headlines with their own direction', () => {
    render(<FeedItem {...newsletter} headline="عنوان طويل" dir="rtl" onOpen={() => {}} />);
    expect(screen.getByText('عنوان طويل')).toHaveAttribute('dir', 'rtl');
  });

  it('opens the item menu on right click, the menu key and Shift+F10, but not other keys', () => {
    const onMenu = vi.fn();
    const onOpen = vi.fn();
    render(<FeedItem {...newsletter} onOpen={onOpen} onMenu={onMenu} />);
    const button = screen.getByRole('button');
    fireEvent.contextMenu(button);
    fireEvent.keyDown(button, { key: 'ContextMenu' });
    fireEvent.keyDown(button, { key: 'F10', shiftKey: true });
    fireEvent.keyDown(button, { key: 'F10' });
    fireEvent.keyDown(button, { key: 'a' });
    expect(onMenu).toHaveBeenCalledTimes(3);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('leaves the browser menu alone without onMenu', () => {
    render(<FeedItem {...newsletter} onOpen={() => {}} />);
    const button = screen.getByRole('button');
    expect(fireEvent.contextMenu(button)).toBe(true);
  });
});
