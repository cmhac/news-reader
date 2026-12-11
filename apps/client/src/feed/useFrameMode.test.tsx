import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setWide } from '../test-setup';
import { useFrameMode } from './useFrameMode';

function Show() {
  return <p>{useFrameMode()}</p>;
}

const root = document.documentElement;
/** MutationObserver callbacks run as microtasks; let them run inside act. */
const setMode = async (mode: string | null) => {
  await act(async () => {
    if (mode) root.setAttribute('data-mode', mode);
    else root.removeAttribute('data-mode');
    await Promise.resolve();
  });
};

afterEach(() => root.removeAttribute('data-mode'));

describe('useFrameMode (spec 041, FR-011)', () => {
  it('follows the app mode on the root as it changes', async () => {
    render(<Show />);
    // The test setup's matchMedia says "light" until setWide(true).
    expect(screen.getByText('light')).toBeInTheDocument();
    await setMode('dark');
    expect(screen.getByText('dark')).toBeInTheDocument();
    await setMode('eink');
    expect(screen.getByText('eink')).toBeInTheDocument();
    await setMode('light');
    expect(screen.getByText('light')).toBeInTheDocument();
    await setMode(null);
    expect(screen.getByText('light')).toBeInTheDocument();
  });

  it('follows the device scheme when the app has no mode of its own', () => {
    render(<Show />);
    expect(screen.getByText('light')).toBeInTheDocument();
    setWide(true); // the stand-in matchMedia reports dark too
    expect(screen.getByText('dark')).toBeInTheDocument();
  });

  it('stops watching once unmounted', async () => {
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
    const { unmount } = render(<Show />);
    unmount();
    expect(disconnect).toHaveBeenCalled();
    disconnect.mockRestore();
  });

  it('works where there is no matchMedia', async () => {
    const was = window.matchMedia;
    // @ts-expect-error some environments have none
    delete window.matchMedia;
    try {
      render(<Show />);
      expect(screen.getByText('light')).toBeInTheDocument();
      await setMode('dark');
      expect(screen.getByText('dark')).toBeInTheDocument();
    } finally {
      window.matchMedia = was;
    }
  });
});
