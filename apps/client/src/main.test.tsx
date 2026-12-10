import { describe, expect, it } from 'vitest';

describe('main entry', () => {
  it('mounts the app into #root and applies the mode from the URL', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    window.history.pushState({}, '', '/privacy?mode=eink');
    await import('./main');
    expect(document.documentElement.getAttribute('data-mode')).toBe('eink');
    expect(
      await import('@testing-library/react').then((m) => m.screen.findAllByText(/Privacy/)),
    ).toBeTruthy();
  });
});
