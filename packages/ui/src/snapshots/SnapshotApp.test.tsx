import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SnapshotApp from './SnapshotApp';
import * as entry from './index';

const at = (path: string) => window.history.pushState({}, '', path);

describe('snapshot pages', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  });
  afterEach(() => {
    document.documentElement.removeAttribute('data-mode');
  });

  const pages: [string, string][] = [
    ['feed-item', 'Feed item'],
    ['letter-frame', 'Newsletter frame'],
    ['nav', 'Navigation'],
    ['source-row', 'Source rows'],
    ['switch', 'Switch'],
    ['radio-row', 'Radio rows'],
    ['states', 'Empty and error states'],
    ['sample-screen', 'Sample screen (built only from the system)'],
    ['feed', 'Feed list'],
    ['sign-in', 'Sign-in block (every state)'],
  ];

  for (const [name, title] of pages) {
    it(`renders ${name}`, () => {
      at(`/__ui/${name}`);
      render(<SnapshotApp />);
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    });
  }

  it('sets the mode from ?mode=', () => {
    at('/__ui/states?mode=eink');
    render(<SnapshotApp />);
    expect(document.documentElement.getAttribute('data-mode')).toBe('eink');
  });

  it('lists every page, keeping the mode, when the name is unknown, and tolerates a trailing slash', () => {
    at('/__ui/nope?mode=dark');
    const { unmount } = render(<SnapshotApp />);
    expect(screen.getByRole('link', { name: 'Feed item' })).toHaveAttribute(
      'href',
      '/__ui/feed-item?mode=dark',
    );
    unmount();
    at('/__ui/states/');
    render(<SnapshotApp />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Empty and error states' }),
    ).toBeInTheDocument();
  });

  it('shows every sign-in state', () => {
    at('/__ui/sign-in');
    render(<SnapshotApp />);
    expect(screen.getAllByRole('button', { name: 'Continue with Google' }).length).toBeGreaterThan(
      5,
    );
    expect(screen.getByRole('button', { name: 'Opening Google…' })).toBeDisabled();
    // Link sent, sent again, and the four code states of spec 053.
    expect(screen.getAllByRole('heading', { name: 'Check your email' })).toHaveLength(7);
    expect(screen.getAllByLabelText('Code from the email')).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
    const alerts = screen.getAllByRole('alert').map((a) => a.textContent);
    expect(alerts).toContain(
      'That code didn’t work. Check it, or send a new email and use the newest code.',
    );
    expect(alerts.some((t) => t?.startsWith('The link was not sent.'))).toBe(true);
  });

  it('is the package snapshot entry', () => {
    expect(entry.default).toBe(SnapshotApp);
  });
});
