import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import {
  CloseIcon,
  ExternalIcon,
  EyeOffIcon,
  ImageIcon,
  ImageOffIcon,
  LinkOffIcon,
  MailOpenIcon,
  MailUnreadIcon,
  MoreIcon,
  StopFollowingIcon,
} from './icons';

describe('image icons (spec 039)', () => {
  it('draw as decorative 24 px stroke icons in the current color', () => {
    for (const Icon of [ImageIcon, ImageOffIcon]) {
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

describe('spec 043 icons', () => {
  it('draw as decorative 24 px icons', () => {
    for (const Icon of [EyeOffIcon, MoreIcon, CloseIcon]) {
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
