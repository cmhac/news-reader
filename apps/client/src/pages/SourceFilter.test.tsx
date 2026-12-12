import { fireEvent, render, screen, within } from '@testing-library/react';
import type { SourceCount } from '../data/feedApi';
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

describe('SourceFilter: counts for newsletters only (spec 059, #111)', () => {
  const row = (key: string, kind: SourceCount['kind'], unread: number): SourceCount => ({
    key,
    filter: { kind: kind === 'newsletter' ? 'sender' : 'source', id: key },
    name: key,
    kind,
    unread,
    total: 5,
    hidden: false,
    avatar: null,
  });
  const show = (total: number, counts: SourceCount[]) =>
    render(
      <SourceFilter
        filter={{ kind: 'all' }}
        counts={counts}
        total={total}
        onChoose={() => {}}
        onClose={() => {}}
        showHidden={false}
        onShowHidden={() => {}}
      />,
    );

  it('gives outlets no count, newsletters theirs, and All sources the newsletter total', () => {
    show(3, [row('Tribune', 'outlet', 40), row('Platformer', 'newsletter', 3)]);
    const list = screen.getByRole('listbox');
    expect(within(list).getByRole('option', { name: /All sources/ })).toHaveTextContent(
      'All sources3 unread newsletters',
    );
    expect(within(list).getByRole('option', { name: /Tribune/ })).not.toHaveTextContent(/unread/);
    expect(within(list).getByRole('option', { name: /Platformer/ })).toHaveTextContent('3 unread');
  });

  it('shows no All sources count when no newsletter is unread, and the singular for one', () => {
    const { unmount } = show(0, [row('Tribune', 'outlet', 40)]);
    expect(screen.getByRole('option', { name: /All sources/ })).not.toHaveTextContent(/unread/);
    unmount();
    show(1, [row('Platformer', 'newsletter', 1), row('Money', 'newsletter', 0)]);
    expect(screen.getByRole('option', { name: /Money/ })).toHaveTextContent('0 unread');
    expect(screen.getByRole('option', { name: /All sources/ })).toHaveTextContent(
      '1 unread newsletter',
    );
  });
});
