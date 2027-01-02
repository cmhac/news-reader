import type { Page, PlaywrightTestOptions } from '@playwright/test';

/** Spec 148: a Galaxy S24 Ultra, a small phone and a large one, each held sideways. */
export const ULTRA = { width: 832, height: 384 };
export const SMALL = { width: 667, height: 375 };
export const LARGE = { width: 932, height: 430 };

/** A phone that is on its side from the start. The screen matters: it tells a phone from a window. */
export const sideways = (
  size = ULTRA,
): Partial<PlaywrightTestOptions> & { screen: { width: number; height: number } } => ({
  viewport: size,
  screen: size,
  hasTouch: true,
  isMobile: true,
});

/** Turns the phone upright or onto its side; its screen stays the same one. */
export async function turn(page: Page, to: 'upright' | 'side', size = ULTRA): Promise<void> {
  const { width, height } = size;
  await page.setViewportSize(to === 'side' ? { width, height } : { width: height, height: width });
  const layout = page.locator('.nr-app--side');
  await (to === 'side'
    ? layout.waitFor({ state: 'attached' })
    : layout.waitFor({ state: 'detached' }));
  // The list and the newsletter put the reader's place back once they are laid out.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

/**
 * The status bar, cutout and gesture bar of an S24 Ultra on its side, as its browser reports them.
 * The cutout is at the left or the right, depending on which way the phone was turned.
 */
export async function withCutout(page: Page, at: 'left' | 'right' = 'left'): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: 30, bottom: 15, left: at === 'left' ? 34 : 0, right: at === 'right' ? 34 : 0 },
  });
}

/** What a page gets wrong: wider than the screen, or a control cut off, off the side or under the cutout. */
export const problems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) out.push(`page is ${root.scrollWidth} wide`);
    const probe = document.body.appendChild(document.createElement('div'));
    probe.style.cssText =
      'position:fixed;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)';
    const safe = getComputedStyle(probe);
    const left = parseFloat(safe.paddingLeft);
    const right = root.clientWidth - parseFloat(safe.paddingRight);
    probe.remove();
    const scrollsAcross = (el: Element | null): boolean =>
      el !== null &&
      (/auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth
        ? true
        : scrollsAcross(el.parentElement));
    for (const el of document.querySelectorAll('button, a[href], input, select, [role="switch"]')) {
      const box = el.getBoundingClientRect();
      const shown = el.checkVisibility({ visibilityProperty: true }) && box.width > 1;
      if (!shown || el.closest('.nr-sr-only')) continue;
      const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30);
      if ((box.left < left - 0.5 || box.right > right + 0.5) && !scrollsAcross(el))
        out.push(`"${name}" is off the side or under the cutout`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'hidden')
        out.push(`"${name}" is cut off`);
    }
    for (const el of document.querySelectorAll(
      '.nr-app--side .nr-page, .nr-app--side .nr-app__body',
    ))
      if (el.scrollWidth > el.clientWidth) out.push(`${el.className} scrolls sideways`);
    return out;
  });
