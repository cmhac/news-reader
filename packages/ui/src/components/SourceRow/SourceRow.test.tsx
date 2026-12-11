import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SourceRow } from './SourceRow';

describe('SourceRow', () => {
  it('is a checkbox whose state is not carried by colour alone', () => {
    const onToggle = vi.fn();
    render(<SourceRow name="NPR" kindLabel="Outlet" checked newCount={1} onToggle={onToggle} />);
    const box = screen.getByRole('checkbox', { name: /NPR/ });
    expect(box).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(box);
    expect(onToggle).toHaveBeenCalledOnce();
    expect(screen.getByText('1 new')).toBeInTheDocument();
    expect(screen.getByText('Outlet')).toBeInTheDocument();
  });

  it('shows an unchecked source with zero new items quietly', () => {
    render(
      <SourceRow
        name="NBC News"
        kindLabel="Outlet"
        checked={false}
        newCount={0}
        onToggle={() => {}}
      />,
    );
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('0 new')).toHaveClass('nr-source-row__count--none');
  });

  it('shows the source logo and colours a new count by type (spec 038)', () => {
    const { container, rerender } = render(
      <SourceRow
        name="Money Stuff"
        kindLabel="Newsletter"
        kind="newsletter"
        checked
        newCount={2}
        onToggle={() => {}}
      />,
    );
    expect(container.querySelector('.nr-logo')).toHaveAttribute('data-kind', 'newsletter');
    expect(screen.getByText('2 new')).toHaveClass('nr-source-row__count--newsletter');
    rerender(
      <SourceRow
        name="NPR"
        kindLabel="Outlet"
        kind="news"
        logo="https://cdn.bsky.app/n.jpg"
        checked
        newCount={0}
        onToggle={() => {}}
      />,
    );
    expect(container.querySelector('.nr-logo img')).toHaveAttribute(
      'src',
      'https://cdn.bsky.app/n.jpg',
    );
    expect(screen.getByText('0 new')).not.toHaveClass('nr-source-row__count--news');
  });
});
