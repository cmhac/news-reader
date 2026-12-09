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
});
