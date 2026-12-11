import { describe, expect, it, vi } from 'vitest';

const createShell = vi.fn(async () => undefined);
vi.mock('electron', () => ({ default: { fake: true } }));
vi.mock('./shell.js', () => ({ createShell }));
const installAbout = vi.fn(async () => undefined);
vi.mock('./about.js', () => ({ installAbout }));

describe('main', () => {
  it('starts the shell with the real process settings', async () => {
    await import('./main.js');
    expect(createShell).toHaveBeenCalledWith(
      { fake: true },
      expect.objectContaining({
        env: process.env,
        platform: process.platform,
        here: expect.stringMatching(/apps[\\/]desktop[\\/]src$/),
      }),
    );
    expect(installAbout).toHaveBeenCalledWith({ fake: true }, process.platform);
  });
});
