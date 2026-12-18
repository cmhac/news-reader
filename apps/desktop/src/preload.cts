// Spec 102: the one call the app's pages get from the desktop shell. Sandboxed preloads must be
// CommonJS and may only require 'electron', so this file stands alone (shell.ts names the channels).
import type { ContextBridge, IpcRenderer } from 'electron';

export const BADGE_CHANNEL = 'nr:set-badge';
export const BADGE_SUPPORT_CHANNEL = 'nr:badge-supported';

type Bridge = Pick<ContextBridge, 'exposeInMainWorld'>;
type Ipc = Pick<IpcRenderer, 'invoke' | 'sendSync'>;

/** Exposes `window.newsReader`: the dock count (FR-019) and whether this computer shows one. */
export function exposeBridge(bridge: Bridge, ipc: Ipc): void {
  bridge.exposeInMainWorld('newsReader', {
    badgeSupported: ipc.sendSync(BADGE_SUPPORT_CHANNEL) === true,
    setBadge: async (count: number): Promise<boolean> =>
      (await ipc.invoke(BADGE_CHANNEL, count)) === true,
  });
}

/** Runs only in Electron's renderer; tests call it with fakes. */
export function run(
  proc: { type?: string },
  load: (id: 'electron') => { contextBridge: Bridge; ipcRenderer: Ipc },
): void {
  if (proc.type !== 'renderer') return;
  const { contextBridge, ipcRenderer } = load('electron');
  exposeBridge(contextBridge, ipcRenderer);
}

run(process, require as (id: 'electron') => { contextBridge: Bridge; ipcRenderer: Ipc });
