import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SourceFilter } from './SourceFilter';

describe('SourceFilter: Show hidden items (spec 043)', () => {
  it('ends with the switch row and its hint, and toggles it', () => {
    const onShowHidden = vi.fn();
    const { rerender } = render(
      <SourceFilter
        filter={{ kind: 'all' }}
        counts={[]}
        total={0}
        onChoose={() => {}}
        onClose={() => {}}
        showHidden={false}
        onShowHidden={onShowHidden}
      />,
    );
    const toggle = screen.getByRole('switch', { name: 'Show hidden items' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Turns off again next time you open the app')).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(onShowHidden).toHaveBeenCalledWith(true);
    rerender(
      <SourceFilter
        filter={{ kind: 'all' }}
        counts={[]}
        total={0}
        onChoose={() => {}}
        onClose={() => {}}
        showHidden
        onShowHidden={onShowHidden}
      />,
    );
    expect(screen.getByRole('switch', { name: 'Show hidden items' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});
