import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NavTabs } from './NavTabs';

describe('NavTabs', () => {
  it('shows Feed, Sources, Saved and Settings (spec 100) and marks the active one with aria-current', () => {
    render(<NavTabs active="sources" onChange={() => {}} />);
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Feed',
      'Sources',
      'Collections',
      'Settings',
    ]);
    expect(
      screen.getByRole('button', { name: 'Collections' }).querySelector('[data-icon="bookmark"]'),
    ).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Sources' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Feed' })).not.toHaveAttribute('aria-current');
  });

  it('reports the chosen tab', () => {
    const onChange = vi.fn();
    render(<NavTabs active="feed" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(onChange).toHaveBeenCalledWith('settings');
  });

  it('can be given another landmark name when two navigations share a page', () => {
    render(<NavTabs active="feed" onChange={() => {}} label="Other" />);
    expect(screen.getByRole('navigation', { name: 'Other' })).toBeInTheDocument();
  });

  it('shows a count on a place and adds it to the accessible name', () => {
    const { rerender } = render(
      <NavTabs
        active="feed"
        onChange={() => {}}
        badges={{ settings: 120 }}
        badgeLabel={(_place, n) => `${n} senders waiting`}
      />,
    );
    const settings = screen.getByRole('button', { name: 'Settings 120 senders waiting' });
    expect(settings).toHaveTextContent('99+');
    rerender(<NavTabs active="feed" onChange={() => {}} badges={{ settings: 3 }} />);
    expect(screen.getByRole('button', { name: 'Settings 3 new' })).toHaveTextContent('3');
    rerender(<NavTabs active="feed" onChange={() => {}} badges={{ settings: 0 }} />);
    expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
  });
  it('adds Admin last for administrators, with its own count (spec 078)', () => {
    const onChange = vi.fn();
    render(<NavTabs active="admin" onChange={onChange} admin badges={{ admin: 2 }} />);
    const names = screen.getAllByRole('button').map((b) => b.textContent);
    expect(names[names.length - 1]).toMatch(/Admin/);
    expect(names[names.length - 1]).toContain('2');
    // Tabs share the width in whole pixels by count (spec 078).
    expect(screen.getByRole('navigation').style.getPropertyValue('--nr-tab-count')).toBe('5');
    const admin = screen.getByRole('button', { name: /Admin/ });
    expect(admin).toHaveAttribute('aria-current', 'page');
    fireEvent.click(admin);
    expect(onChange).toHaveBeenCalledWith('admin');
  });
});
