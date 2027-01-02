import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import {
  AdminIcon,
  BookmarkIcon,
  CheckIcon,
  NoneIcon,
  RisingIcon,
  MoveIcon,
  StackIcon,
  SplitIcon,
  TagIcon,
  ChevronRight,
  CollectionAddIcon,
  DeleteIcon,
  RemoveIcon,
  RenameIcon,
  CloseIcon,
  ExternalIcon,
  EyeOffIcon,
  ImageIcon,
  ImageOffIcon,
  LinkOffIcon,
  MailOpenIcon,
  MailUnreadIcon,
  MoreIcon,
  NewsIcon,
  StopFollowingIcon,
  UnsaveIcon,
} from './icons';

describe('image icons (spec 039)', () => {
  it('draw as decorative 24 px stroke icons in the current color', () => {
    for (const Icon of [ImageIcon, ImageOffIcon, AdminIcon]) {
      const { container, unmount } = render(<Icon />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      unmount();
    }
  });

  it('look different for loaded and hidden images', () => {
    const on = render(<ImageIcon />).container.innerHTML;
    const off = render(<ImageOffIcon />).container.innerHTML;
    expect(on).not.toEqual(off);
  });
});

describe('spec 043 and 139 icons', () => {
  it('draw as decorative 24 px icons', () => {
    for (const Icon of [EyeOffIcon, MoreIcon, CloseIcon, NewsIcon]) {
      const { container, unmount } = render(<Icon />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      unmount();
    }
  });
});

describe('spec 057 icons', () => {
  it('draw as named, decorative 24 px stroke icons', () => {
    const named: [() => ReactElement, string][] = [
      [MailOpenIcon, 'mail-open'],
      [MailUnreadIcon, 'mail-unread'],
      [StopFollowingIcon, 'stop-following'],
      [LinkOffIcon, 'link-off'],
      [ExternalIcon, 'external'],
    ];
    for (const [Icon, name] of named) {
      const { container, unmount } = render(<Icon />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveAttribute('data-icon', name);
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      unmount();
    }
  });
});

describe('spec 084 icons', () => {
  it('draw a decorative plus and the feed lines', async () => {
    const { FeedIcon, PlusIcon } = await import('./icons');
    const plus = render(<PlusIcon />).container.querySelector('svg')!;
    expect(plus).toHaveAttribute('data-icon', 'plus');
    expect(plus).toHaveAttribute('aria-hidden', 'true');
    expect(render(<FeedIcon />).container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
});

describe('spec 100 bookmark icons', () => {
  it('outline and filled bookmarks differ by fill, not colour', () => {
    const outline = render(<BookmarkIcon />).container.querySelector('svg')!;
    const filled = render(<BookmarkIcon filled />).container.querySelector('svg')!;
    expect(outline).toHaveAttribute('data-icon', 'bookmark');
    expect(outline).toHaveAttribute('fill', 'none');
    expect(filled).toHaveAttribute('data-icon', 'bookmark-filled');
    expect(filled).toHaveAttribute('fill', 'currentColor');
    for (const svg of [outline, filled]) {
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('unsave is a bookmark with a cross', () => {
    const svg = render(<UnsaveIcon />).container.querySelector('svg')!;
    expect(svg).toHaveAttribute('data-icon', 'unsave');
    expect(svg.querySelectorAll('path')).toHaveLength(2);
  });
});

describe('spec 110 collection icons', () => {
  it('are named decorative stroke icons', () => {
    const icons: [() => ReactElement, string][] = [
      [CollectionAddIcon, 'collection-add'],
      [RemoveIcon, 'remove'],
      [RenameIcon, 'rename'],
      [DeleteIcon, 'delete'],
      [ChevronRight, 'chevron-right'],
      [CheckIcon, 'check'],
      [TagIcon, 'tag'],
      [SplitIcon, 'split'],
      [NoneIcon, 'none'],
      [RisingIcon, 'rising'],
      [MoveIcon, 'move'],
    ];
    for (const [Icon, name] of icons) {
      const { container, unmount } = render(<Icon />);
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveAttribute('data-icon', name);
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      unmount();
    }
  });

  it('draws the queue outlined, or filled when something is in it (spec 149)', () => {
    const { container } = render(
      <>
        <StackIcon />
        <StackIcon filled />
      </>,
    );
    expect(container.querySelector('[data-icon="stack"] rect')).toHaveAttribute('fill', 'none');
    expect(container.querySelector('[data-icon="stack-filled"] rect')).toHaveAttribute(
      'fill',
      'currentColor',
    );
  });
});
