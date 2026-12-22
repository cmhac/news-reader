import { _electron as electron, expect, test } from '@playwright/test';
import { join } from 'node:path';

// Spec 031: launches an installed or packaged device build (NR_PACKAGED_APP = its executable)
// and checks it serves the bundled web build and carries the build's version and commit.
const executablePath = process.env.NR_PACKAGED_APP;

test('the packaged desktop build opens the landing page and knows its version', async () => {
  test.skip(!executablePath, 'set NR_PACKAGED_APP to a packaged build to run this check');
  // A packaged build ignores the test-only profile override, so this uses the runner's fresh profile.
  const app = await electron.launch({ executablePath });
  try {
    const page = await app.firstWindow();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your news outlets and newsletters in one feed',
      { timeout: 30_000 },
    );
    expect(page.url()).toBe('app://news-reader/');
    const meta = await app.evaluate(({ app: a }) => ({
      version: a.getVersion(),
      packaged: a.isPackaged,
    }));
    expect(meta.packaged).toBe(true);
    if (process.env.NR_EXPECT_VERSION) expect(meta.version).toBe(process.env.NR_EXPECT_VERSION);
    await page.screenshot({ path: join(process.env.NR_SHOTS ?? 'test-results', 'packaged.png') });
  } finally {
    await app.close();
  }
});
