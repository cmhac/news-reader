import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CloseIcon, EyeOffIcon, ImageIcon, ImageOffIcon, MoreIcon } from './icons';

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
