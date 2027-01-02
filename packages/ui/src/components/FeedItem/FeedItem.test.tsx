import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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
  it('puts the time beside the outlet in a trend card’s row (spec 141)', () => {
    const row: FeedItemModel = { ...article, variant: 'row', logo: { name: 'The Atlantic' } };
    const { container, rerender } = render(<FeedItem {...row} onOpen={() => {}} />);
    expect(container.querySelector('.nr-feed-item')).toHaveClass('nr-feed-item--row');
    expect(container.querySelector('.nr-feed-item__from > .nr-feed-item__time')).toHaveTextContent(
      '2:41p',
    );
    expect(screen.getAllByText('2:41p')).toHaveLength(1);
    rerender(<FeedItem {...row} hidden onOpen={() => {}} />);
    expect(screen.getAllByText('2:41p')).toHaveLength(1);
    rerender(<FeedItem {...row} logo={undefined} onOpen={() => {}} />);
    expect(screen.getAllByText('2:41p')).toHaveLength(1);
  });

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

  it('renders a newsletter as plain text with no box and only its name (spec 049)', () => {
    const { container } = render(<FeedItem {...newsletter} onOpen={() => {}} />);
    expect(container.querySelector('.nr-source')).toHaveTextContent(/^Platformer$/);
    expect(screen.queryByText(/Letter/)).toBeNull();
    expect(screen.getByText('A short note on what changed this week.')).toBeInTheDocument();
    expect(container.querySelector('img, [role=img]')).toBeNull();
    expect(container.querySelector('.nr-feed-item--boxed')).toBeNull();
  });

  it('keeps a newsletter name that contains "Letter" whole', () => {
    const { container } = render(
      <FeedItem {...newsletter} source="Morning Letter" onOpen={() => {}} />,
    );
    expect(container.querySelector('.nr-source')).toHaveTextContent(/^Morning Letter$/);
  });

  it('tells screen readers a newsletter is a newsletter, without showing it (spec 049)', () => {
    const { container } = render(<FeedItem {...newsletter} onOpen={() => {}} />);
    const cues = [...container.querySelectorAll('.nr-sr-only')].map((n) => n.textContent);
    expect(cues).toContain('Newsletter');
    expect(screen.getByRole('button')).toHaveAccessibleName(/Newsletter.*Platformer/);
  });

  it('gives news and Bluesky items no newsletter cue', () => {
    for (const model of [article, bluesky]) {
      const { container, unmount } = render(<FeedItem {...model} onOpen={() => {}} />);
      expect(container.textContent).not.toMatch(/Newsletter/);
      unmount();
    }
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

describe('FeedItem type colours, read state and logos (spec 038)', () => {
  const css = readFileSync(join(__dirname, 'FeedItem.css'), 'utf8');
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThanOrEqual(0);
    return css.slice(at, css.indexOf('}', at));
  };

  it('marks every item with its kind and read state', () => {
    for (const item of [article, newsletter, bluesky]) {
      for (const read of [false, true]) {
        const { container, unmount } = render(<FeedItem {...item} read={read} onOpen={() => {}} />);
        const el = container.querySelector('.nr-feed-item');
        expect(el).toHaveAttribute('data-kind', item.kind);
        expect(el).toHaveAttribute('data-read', String(read));
        unmount();
      }
    }
  });

  it('colours the unread bar and time by item type, and only unread items (FR-003, FR-004)', () => {
    const tokens = { article: 'news', newsletter: 'newsletter', bluesky: 'bluesky' };
    for (const [kind, token] of Object.entries(tokens)) {
      const unread = `.nr-feed-item[data-read='false'][data-kind='${kind}']`;
      expect(rule(`${unread} .nr-feed-item__body`)).toContain(`var(--nr-color-${token})`);
      expect(rule(`${unread} .nr-feed-item__time`)).toContain(`var(--nr-color-${token}-text)`);
    }
    expect(css).not.toMatch(/data-read='true'[^{]*\{[^}]*--nr-color-(news|newsletter|bluesky)/);
  });

  it('turns read pictures and logos gray (FR-008, issue #56)', () => {
    expect(
      rule(
        ".nr-feed-item[data-read='true'] .nr-feed-item__lead-image,\n.nr-feed-item[data-read='true'] .nr-feed-item__thumb",
      ),
    ).toContain('grayscale(1)');
  });

  it('shows the logo before the source label, gray when read (FR-010)', () => {
    const { container, rerender } = render(
      <FeedItem
        {...article}
        logo={{ name: 'Chicago Tribune', src: 'https://cdn.bsky.app/c.jpg' }}
        onOpen={() => {}}
      />,
    );
    const logo = container.querySelector('.nr-logo');
    expect(logo).toHaveAttribute('data-kind', 'news');
    expect(logo).toHaveAttribute('data-read', 'false');
    expect(logo?.nextElementSibling).toHaveClass('nr-source');
    rerender(<FeedItem {...newsletter} read logo={{ name: 'Money Stuff' }} onOpen={() => {}} />);
    expect(container.querySelector('.nr-logo')).toHaveAttribute('data-kind', 'newsletter');
    expect(container.querySelector('.nr-logo')).toHaveAttribute('data-read', 'true');
    expect(container.querySelector('.nr-logo__initials')).toHaveTextContent('MS');
  });

  it('shows no logo when the item has none', () => {
    const { container } = render(<FeedItem {...bluesky} onOpen={() => {}} />);
    expect(container.querySelector('.nr-logo')).toBeNull();
  });

  it('adds a separate More actions button only with menuLabel and onMenu (spec 043)', () => {
    const onMenu = vi.fn();
    const onOpen = vi.fn();
    const { container, rerender } = render(
      <FeedItem {...article} onOpen={onOpen} onMenu={onMenu} menuLabel="More actions for X" />,
    );
    const more = screen.getByRole('button', { name: 'More actions for X' });
    expect(more).toHaveAttribute('aria-haspopup', 'dialog');
    expect(container.querySelector('.nr-feed-item--menu')).not.toBeNull();
    fireEvent.click(more);
    expect(onMenu).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    rerender(<FeedItem {...article} onOpen={onOpen} onMenu={onMenu} />);
    expect(screen.queryByRole('button', { name: 'More actions for X' })).toBeNull();
    rerender(<FeedItem {...article} onOpen={onOpen} menuLabel="More actions for X" />);
    expect(screen.queryByRole('button', { name: 'More actions for X' })).toBeNull();
  });

  it('draws a hidden item read, labelled Hidden, without the unread note (spec 043)', () => {
    const { container } = render(<FeedItem {...newsletter} hidden onOpen={() => {}} />);
    const root = container.querySelector('.nr-feed-item');
    expect(root).toHaveAttribute('data-hidden', 'true');
    expect(root).toHaveAttribute('data-read', 'true');
    expect(screen.getByText('Hidden')).toBeInTheDocument();
    expect(screen.queryByText('Unread')).toBeNull();
    const plain = render(<FeedItem {...newsletter} onOpen={() => {}} />).container;
    expect(plain.querySelector('.nr-feed-item')).not.toHaveAttribute('data-hidden');
  });
});

describe('FeedItem newsletter pictures (spec 044)', () => {
  const css = readFileSync(join(__dirname, 'FeedItem.css'), 'utf8');
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThanOrEqual(0);
    return css.slice(at, css.indexOf('}', at));
  };
  const pics = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ src: `https://cdn.example/${i}.jpg`, alt: '' }));
  const loaded = (img: Element, width: number, height: number) => {
    Object.defineProperty(img, 'naturalWidth', { value: width, configurable: true });
    Object.defineProperty(img, 'naturalHeight', { value: height, configurable: true });
    fireEvent.load(img);
  };

  it('shows one picture as the lead or as the thumbnail', () => {
    const { container, rerender } = render(
      <FeedItem {...newsletter} images={pics(1)} variant="lead" onOpen={() => {}} />,
    );
    const lead = container.querySelector('img.nr-feed-item__lead-image');
    expect(lead).toHaveAttribute('src', 'https://cdn.example/0.jpg');
    expect(lead).toHaveAttribute('alt', '');
    expect(lead).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(lead).toHaveAttribute('loading', 'lazy');
    expect(container.querySelector('.nr-feed-item--lead')).not.toBeNull();
    rerender(<FeedItem {...newsletter} images={pics(1)} variant="compact" onOpen={() => {}} />);
    expect(container.querySelector('img.nr-feed-item__thumb')).not.toBeNull();
    expect(container.querySelector('.nr-feed-item--lead')).toBeNull();
  });

  it('draws no picture area without pictures, even when asked for a lead', () => {
    const { container } = render(
      <FeedItem {...newsletter} images={[]} variant="lead" onOpen={() => {}} />,
    );
    expect(container.querySelector('.nr-feed-item--lead')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('makes a collage of 2 or 3 tied pictures, in lead and thumbnail', () => {
    for (const variant of ['lead', 'compact'] as const) {
      const { container, unmount } = render(
        <FeedItem {...newsletter} images={pics(4)} variant={variant} onOpen={() => {}} />,
      );
      const collage = container.querySelector('.nr-feed-item__collage');
      expect(collage).toHaveAttribute('data-count', '3');
      expect(collage?.querySelectorAll('img.nr-feed-item__cell')).toHaveLength(3);
      unmount();
    }
    const { container } = render(
      <FeedItem {...newsletter} images={pics(2)} variant="compact" onOpen={() => {}} />,
    );
    expect(container.querySelector('.nr-feed-item__collage')).toHaveAttribute('data-count', '2');
  });

  it('drops a picture that fails or loads too small; one left is a normal picture', () => {
    const { container } = render(
      <FeedItem {...newsletter} images={pics(3)} variant="compact" onOpen={() => {}} />,
    );
    const cells = container.querySelectorAll('img.nr-feed-item__cell');
    fireEvent.error(cells[0]!);
    expect(container.querySelector('.nr-feed-item__collage')).toHaveAttribute('data-count', '2');
    loaded(container.querySelectorAll('img.nr-feed-item__cell')[0]!, 600, 300); // big enough: kept
    expect(container.querySelectorAll('img.nr-feed-item__cell')).toHaveLength(2);
    loaded(container.querySelectorAll('img.nr-feed-item__cell')[0]!, 120, 60);
    expect(container.querySelector('.nr-feed-item__collage')).toBeNull();
    const last = container.querySelector('img.nr-feed-item__thumb');
    expect(last).toHaveAttribute('src', 'https://cdn.example/2.jpg');
    loaded(last!, 300, 100);
    expect(container.querySelector('img')).toBeNull();
  });

  it('turns collages gray when read and in e-ink (FR-013)', () => {
    const { container } = render(
      <FeedItem {...newsletter} read images={pics(2)} variant="compact" onOpen={() => {}} />,
    );
    // the collage carries the thumbnail class, so the read rule's filter covers every cell
    expect(container.querySelector('.nr-feed-item__collage')).toHaveClass('nr-feed-item__thumb');
    expect(
      rule(
        ":root[data-mode='eink'] .nr-feed-item[data-kind='newsletter'] .nr-feed-item__lead-image,\n:root[data-mode='eink'] .nr-feed-item[data-kind='newsletter'] .nr-feed-item__thumb",
      ),
    ).toContain('grayscale(1)');
  });

  it('ignores pictures on other kinds of items', () => {
    const { container } = render(
      <FeedItem {...bluesky} images={pics(1)} variant="lead" onOpen={() => {}} />,
    );
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('the reading queue (spec 149)', () => {
  it('marks a queued item beside its time, and says so', () => {
    const { container, rerender } = render(<FeedItem {...article} queued onOpen={() => {}} />);
    const time = container.querySelector('.nr-feed-item__time');
    expect(time?.querySelector('[data-icon="stack-filled"]')).toBeInTheDocument();
    expect(time).toHaveTextContent('In queue');
    rerender(<FeedItem {...article} onOpen={() => {}} />);
    expect(screen.queryByText('In queue')).toBeNull();
  });

  it('has a button under ⋯ that says what it does', () => {
    const onToggleQueue = vi.fn();
    const onOpen = vi.fn();
    const props = { ...newsletter, onOpen, onMenu: () => {}, menuLabel: 'More', onToggleQueue };
    const { rerender } = render(<FeedItem {...props} />);
    const add = screen.getByRole('button', { name: `Add to queue: ${newsletter.headline}` });
    expect(add.querySelector('.nr-feed-item__tip')).toHaveTextContent('Add to queue');
    expect(screen.getByRole('button', { name: 'More' }).nextElementSibling).toBe(add);
    fireEvent.click(add);
    expect(onToggleQueue).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    rerender(<FeedItem {...props} queued />);
    const remove = screen.getByRole('button', {
      name: `Remove from queue: ${newsletter.headline}`,
    });
    expect(remove).toHaveAttribute('data-queued', 'true');
  });

  it('leaves the button out where there is no ⋯ button', () => {
    render(<FeedItem {...article} onOpen={() => {}} onMenu={() => {}} onToggleQueue={() => {}} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});
