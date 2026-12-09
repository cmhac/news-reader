import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NavTabs } from './NavTabs';

describe('NavTabs', () => {
  it('shows Feed, Sources and Settings and marks the active one with aria-current', () => {
    render(<NavTabs active="sources" onChange={() => {}} />);
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Feed',
      'Sources',
      'Settings',
    ]);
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
});
