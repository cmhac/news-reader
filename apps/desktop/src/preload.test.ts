import Module from 'node:module';
import { describe, expect, it, vi } from 'vitest';

type Listener = (event: unknown, state: unknown) => void;

// The preload requires 'electron' the CommonJS way (sandboxed preloads have only require).
const exposed: Record<string, unknown> = {};
const listeners = new Map<string, Listener>();
const ipcRenderer = {
  invoke: vi.fn(() => Promise.resolve('ignored')),
  on: vi.fn((channel: string, fn: Listener) => listeners.set(channel, fn)),
  removeListener: vi.fn((channel: string) => listeners.delete(channel)),
};
const fakeElectron = {
  contextBridge: { exposeInMainWorld: (key: string, api: unknown) => (exposed[key] = api) },
  ipcRenderer,
};
const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown };
const load = loader._load;
loader._load = function (request: string, ...rest: unknown[]) {
  return request === 'electron' ? fakeElectron : load.call(this, request, ...rest);
};

interface Api {
  open: (url: string, rect: unknown) => Promise<void>;
  setRect: (rect: unknown) => Promise<void>;
  reload: () => Promise<void>;
  back: () => Promise<void>;
  forward: () => Promise<void>;
  close: () => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  onState: (fn: (s: unknown) => void) => () => void;
}

describe('desktop preload', () => {
  it('exposes only nrDesktop.article, which calls the main process', async () => {
    // @ts-expect-error -- the preload is a plain script (no exports), run for its effect.
    await import('./preload.js');
    expect(Object.keys(exposed)).toEqual(['nrDesktop']);
    const api = (exposed.nrDesktop as { article: Api }).article;
    const rect = { x: 0, y: 0, width: 1, height: 1, visible: true };
    await expect(api.open('https://a.example/', rect)).resolves.toBeUndefined();
    await api.setRect(rect);
    await api.reload();
    await api.back();
    await api.forward();
    await api.close();
    await api.openExternal('https://a.example/');
    expect(ipcRenderer.invoke.mock.calls).toEqual([
      ['article:open', 'https://a.example/', rect],
      ['article:rect', rect],
      ['article:reload'],
      ['article:back'],
      ['article:forward'],
      ['article:close'],
      ['article:external', 'https://a.example/'],
    ]);
  });

  it('passes state events to the listener until it stops', () => {
    const api = (exposed.nrDesktop as { article: Api }).article;
    const seen: unknown[] = [];
    const stop = api.onState((s) => seen.push(s));
    listeners.get('article:state')!({}, { url: 'https://a.example/' });
    expect(seen).toEqual([{ url: 'https://a.example/' }]);
    stop();
    expect(listeners.has('article:state')).toBe(false);
  });
});
