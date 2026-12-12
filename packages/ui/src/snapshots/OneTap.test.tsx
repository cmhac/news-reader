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

  it('marks news read in one tap and leaves it to the browser (spec 033)', () => {
    const { container } = render(<SampleScreen />);
    fireEvent.click(screen.getByRole('button', { name: /The long afternoon/ }));
    expect(container.querySelector('.nr-frame')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Feed' })).toBeInTheDocument();
  });

  it('goes back to the feed and marks the opened newsletter read, then unread again', () => {
    render(<SampleScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Why every app/ }));
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Mark unread' }));
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Mark read' }));
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.getByRole('menuitem', { name: 'Mark unread' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to feed' }));
    expect(screen.getByRole('heading', { name: 'Feed' })).toBeInTheDocument();
  });

  it('opens a newsletter in the frame in one tap, with the images banner (spec 047)', () => {
    render(<SampleScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Why every app/ }));
    expect(screen.getByText('Platformer', { selector: '.nr-frame__sender' })).toBeInTheDocument();
    const banner = screen.getByRole('region', { name: 'Remote images hidden' });
    expect(banner).toContainElement(screen.getByRole('button', { name: 'Load images' }));
    expect(screen.getByRole('button', { name: 'Back to feed' })).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole('button', { name: /Why every app/ }));
    expect(wide.container.querySelector('.nr-frame--toolbar')).not.toBeNull();
    listeners.forEach((l) => l({ matches: false } as MediaQueryListEvent));
  });
});
