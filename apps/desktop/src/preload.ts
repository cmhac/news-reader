// The desktop window's preload (spec 029). Sandboxed preloads run as a plain script that may
// require only 'electron', so this file has no imports or exports and is compiled as is. It
// exposes only the article view API to the app's own pages; publisher pages never get it.
{
  interface IpcRendererLike {
    invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
    on: (channel: string, listener: (event: unknown, state: unknown) => void) => unknown;
    removeListener: (
      channel: string,
      listener: (event: unknown, state: unknown) => void,
    ) => unknown;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a sandboxed preload has only require()
  const { contextBridge, ipcRenderer } = require('electron') as {
    contextBridge: { exposeInMainWorld: (key: string, api: unknown) => void };
    ipcRenderer: IpcRendererLike;
  };
  const call = (channel: string, ...args: unknown[]) =>
    ipcRenderer.invoke(channel, ...args).then(() => undefined);

  // The same shape as the client's ArticleBridge (specs/029-native-article-web-view/contracts).
  contextBridge.exposeInMainWorld('nrDesktop', {
    article: {
      open: (url: string, rect: unknown) => call('article:open', url, rect),
      setRect: (rect: unknown) => call('article:rect', rect),
      reload: () => call('article:reload'),
      back: () => call('article:back'),
      forward: () => call('article:forward'),
      close: () => call('article:close'),
      openExternal: (url: string) => call('article:external', url),
      onState: (listener: (state: unknown) => void) => {
        const handler = (_event: unknown, state: unknown) => listener(state);
        ipcRenderer.on('article:state', handler);
        return () => void ipcRenderer.removeListener('article:state', handler);
      },
    },
  });
}
