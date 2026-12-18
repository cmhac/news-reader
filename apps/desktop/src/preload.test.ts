import { describe, expect, it, vi } from 'vitest';
import { BADGE_CHANNEL, BADGE_SUPPORT_CHANNEL, exposeBridge, run } from './preload.cjs';

function fakes(supported: unknown, result: unknown) {
  const exposed: Record<string, unknown> = {};
  const bridge = {
    exposeInMainWorld: vi.fn((key: string, api: unknown) => {
      exposed[key] = api;
    }),
  };
  const ipc = { sendSync: vi.fn(() => supported), invoke: vi.fn(async () => result) };
  return { exposed, bridge, ipc };
}

type Api = { badgeSupported: boolean; setBadge: (n: number) => Promise<boolean> };

describe('preload', () => {
  it('exposes only newsReader with the badge call', async () => {
    const f = fakes(true, true);
    exposeBridge(f.bridge, f.ipc as never);
    expect(Object.keys(f.exposed)).toEqual(['newsReader']);
    const api = f.exposed.newsReader as Api;
    expect(Object.keys(api).sort()).toEqual(['badgeSupported', 'setBadge']);
    expect(api.badgeSupported).toBe(true);
    expect(f.ipc.sendSync).toHaveBeenCalledWith(BADGE_SUPPORT_CHANNEL);
    await expect(api.setBadge(4)).resolves.toBe(true);
    expect(f.ipc.invoke).toHaveBeenCalledWith(BADGE_CHANNEL, 4);
  });

  it('reads anything but true as no badge and a failed set', async () => {
    const f = fakes(undefined, 'yes');
    exposeBridge(f.bridge, f.ipc as never);
    const api = f.exposed.newsReader as Api;
    expect(api.badgeSupported).toBe(false);
    await expect(api.setBadge(1)).resolves.toBe(false);
  });

  it('installs the bridge only in a renderer', () => {
    const f = fakes(false, true);
    const load = vi.fn(() => ({ contextBridge: f.bridge, ipcRenderer: f.ipc as never }));
    run({ type: 'browser' }, load);
    run({}, load);
    expect(load).not.toHaveBeenCalled();
    run({ type: 'renderer' }, load);
    expect(load).toHaveBeenCalledWith('electron');
    expect(f.bridge.exposeInMainWorld).toHaveBeenCalledTimes(1);
  });
});
