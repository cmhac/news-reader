import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { SendersBanner } from './SendersBanner';
import { WaitingContext } from './useWaitingCount';

function At() {
  const { pathname, hash } = useLocation();
  return <p data-testid="at">{`${pathname}${hash}`}</p>;
}

const show = (count: number, connected = true, known = true) => (
  <WaitingContext.Provider value={{ count, set: () => undefined, known }}>
    <MemoryRouter initialEntries={['/feed']}>
      <Routes>
        <Route path="*" element={<SendersBanner connected={connected} />} />
      </Routes>
      <At />
    </MemoryRouter>
  </WaitingContext.Provider>
);

const banner = () => screen.queryByRole('complementary', { name: 'Newsletters to review' });

beforeEach(() => localStorage.clear());

describe('SendersBanner (spec 043)', () => {
  it('names one or more waiting newsletters and opens the review part of Sources (spec 092)', () => {
    const { rerender } = render(show(1));
    expect(screen.getByText('1 newsletter to review')).toBeInTheDocument();
    rerender(show(3));
    expect(screen.getByText('3 newsletters to review')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByTestId('at')).toHaveTextContent('/sources#review');
  });

  it('stays away without Gmail or without waiting senders', () => {
    const { rerender } = render(show(2, false));
    expect(banner()).toBeNull();
    rerender(show(0));
    expect(banner()).toBeNull();
  });

  it('closes until more senders wait, and starts over once none wait', () => {
    const { unmount } = render(show(2));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(banner()).toBeNull();
    unmount();
    const again = render(show(2));
    expect(banner()).toBeNull();
    again.rerender(show(3));
    expect(banner()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    // A 0 before the first answer is not "nobody waits".
    again.rerender(show(0, true, false));
    again.rerender(show(3));
    expect(banner()).toBeNull();
    again.rerender(show(0));
    again.rerender(show(1));
    expect(banner()).not.toBeNull();
  });
});
