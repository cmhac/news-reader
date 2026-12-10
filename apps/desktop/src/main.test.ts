import { describe, expect, it, vi } from 'vitest';

const createShell = vi.fn(async () => undefined);
vi.mock('electron', () => ({ default: { fake: true } }));
vi.mock('./shell.js', () => ({ createShell }));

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
  });
});
