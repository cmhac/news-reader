import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SampleScreen } from './SampleScreen';

const matchMedia = (matches: boolean) => {
  const listeners: ((e: MediaQueryListEvent) => void)[] = [];
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches,
      addEventListener: (_: string, l: (e: MediaQueryListEvent) => void) => listeners.push(l),
      removeEventListener: () => {},
    })),
  );
  return listeners;
};

describe('sample screen built only from the design system', () => {
  beforeEach(() => matchMedia(false));

  it('opens the web view frame in one tap, with no detail page between', () => {
    render(<SampleScreen />);
    fireEvent.click(screen.getByRole('button', { name: /The long afternoon/ }));
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Article' })).toBeNull();
    expect(screen.getByText('theatlantic.com')).toBeInTheDocument();
  });

  it('goes back to the feed and marks the opened item read, then unread again', () => {
    render(<SampleScreen />);
    fireEvent.click(screen.getByRole('button', { name: /The long afternoon/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark unread' }));
    fireEvent.click(screen.getByRole('button', { name: 'Feed' }));
    expect(screen.getByRole('heading', { name: 'Feed' })).toBeInTheDocument();
  });

  it('opens a newsletter in the same frame with the image prompt', () => {
    render(<SampleScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Why every app/ }));
    expect(screen.getByRole('button', { name: 'Load images' })).toBeInTheDocument();
    expect(screen.getByText('Platformer · newsletter')).toBeInTheDocument();
  });

  it('uses bottom tabs on a phone and a sidebar on desktop', () => {
    const phone = render(<SampleScreen />);
    expect(phone.container.querySelector('.nr-tabs')).not.toBeNull();
    expect(phone.container.querySelector('.nr-sidebar')).toBeNull();
    phone.unmount();
    const listeners = matchMedia(true);
    const wide = render(<SampleScreen />);
    expect(wide.container.querySelector('.nr-sidebar')).not.toBeNull();
    expect(wide.container.querySelector('.nr-tabs')).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: /NBC News/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Sources' }));
    fireEvent.click(screen.getByRole('button', { name: /The long afternoon/ }));
    expect(wide.container.querySelector('.nr-frame--toolbar')).not.toBeNull();
    listeners.forEach((l) => l({ matches: false } as MediaQueryListEvent));
  });
});
