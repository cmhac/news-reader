import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NavSidebar } from './NavSidebar';

describe('NavSidebar', () => {
  it('shows the app name, the three places and the children below them', () => {
    render(
      <NavSidebar active="feed" onChange={() => {}}>
        <p>Show in feed</p>
      </NavSidebar>,
    );
    expect(screen.getByText('News reader')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Feed' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Settings' })).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Show in feed')).toBeInTheDocument();
    // Each place has its icon before the label, as on the bottom tabs.
    for (const name of ['Feed', 'Sources', 'Collections', 'Settings'])
      expect(screen.getByRole('button', { name }).querySelector('svg.nr-icon')).not.toBeNull();
  });

  it('lists the places in the order Feed, Sources, Saved, Settings, Admin (spec 100)', () => {
    render(<NavSidebar active="saved" onChange={() => {}} admin />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Feed',
      'Sources',
      'Collections',
      'Settings',
      'Admin',
    ]);
    expect(screen.getByRole('button', { name: 'Collections' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('reports the chosen place and works without children', () => {
    const onChange = vi.fn();
    render(<NavSidebar active="feed" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sources' }));
    expect(onChange).toHaveBeenCalledWith('sources');
  });

  it('can be given another landmark name when two navigations share a page', () => {
    render(<NavSidebar active="feed" onChange={() => {}} label="Other" />);
    expect(screen.getByRole('navigation', { name: 'Other' })).toBeInTheDocument();
  });

  it('shows a count on a place and adds it to the accessible name', () => {
    const { rerender } = render(
      <NavSidebar
        active="feed"
        onChange={() => {}}
        badges={{ settings: 120 }}
        badgeLabel={(_place, n) => `${n} senders waiting`}
      />,
    );
    const settings = screen.getByRole('button', { name: 'Settings 120 senders waiting' });
    expect(settings).toHaveTextContent('99+');
    rerender(<NavSidebar active="feed" onChange={() => {}} badges={{ settings: 3 }} />);
    expect(screen.getByRole('button', { name: 'Settings 3 new' })).toHaveTextContent('3');
    rerender(<NavSidebar active="feed" onChange={() => {}} badges={{ settings: 0 }} />);
    expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
  });
  it('adds Admin last for administrators, with its own count (spec 078)', () => {
    const onChange = vi.fn();
    render(<NavSidebar active="admin" onChange={onChange} admin badges={{ admin: 2 }} />);
    const names = screen.getAllByRole('button').map((b) => b.textContent);
    expect(names[names.length - 1]).toMatch(/Admin/);
    expect(names[names.length - 1]).toContain('2');
    const admin = screen.getByRole('button', { name: /Admin/ });
    expect(admin).toHaveAttribute('aria-current', 'page');
    fireEvent.click(admin);
    expect(onChange).toHaveBeenCalledWith('admin');
  });
});
