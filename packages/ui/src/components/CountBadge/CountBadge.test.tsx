import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { badgeText, CountBadge } from './CountBadge';

describe('CountBadge', () => {
  it('shows the count, 99+ above 99, and nothing at zero', () => {
    expect(badgeText(0)).toBeNull();
    expect(badgeText(-3)).toBeNull();
    expect(badgeText(7)).toBe('7');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });

  it('draws a square badge hidden from assistive technology', () => {
    const { container, rerender } = render(<CountBadge count={92} />);
    const badge = container.querySelector('.nr-count-badge');
    expect(badge).toHaveTextContent('92');
    expect(badge).toHaveAttribute('aria-hidden', 'true');
    rerender(<CountBadge count={5} announce />);
    expect(container.querySelector('.nr-count-badge')).not.toHaveAttribute('aria-hidden');
    rerender(<CountBadge count={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});
