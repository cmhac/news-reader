import { describe, expect, it } from 'vitest';

describe('main entry', () => {
  it('mounts the app into #root and applies the e-ink mode from the URL', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    window.history.pushState({}, '', '/feed?mode=eink');
    await import('./main');
    expect(document.documentElement.classList.contains('eink')).toBe(true);
    expect(
      await import('@testing-library/react').then((m) =>
        m.screen.findByText('Placeholder story one'),
      ),
    ).toBeTruthy();
  });
});
