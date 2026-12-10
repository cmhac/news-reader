import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { aboutText, buildMetadata, installAbout, type AboutElectron } from './about.js';

function fakeElectron(opts: { help?: boolean; menu?: boolean } = {}) {
  const appended: { label: string; click: () => void }[] = [];
  const helpSubmenu = {
    append: (item: { label: string; click: () => void }) => appended.push(item),
  };
  const added: Record<string, unknown>[] = [];
  const menu = {
    append: (item: Record<string, unknown>) => added.push(item),
    items: [
      { role: 'filemenu', submenu: { append: vi.fn() } },
      ...(opts.help === false ? [] : [{ role: 'help', submenu: helpSubmenu }]),
    ],
  };
  const e = {
    app: {
      getVersion: () => '1.2.3',
      getAppPath: () => '/app',
      whenReady: () => Promise.resolve(),
      setAboutPanelOptions: vi.fn(),
    },
    Menu: {
      getApplicationMenu: () => (opts.menu === false ? null : menu),
      setApplicationMenu: vi.fn(),
    },
    MenuItem: class {
      constructor(o: Record<string, unknown>) {
        Object.assign(this, o);
      }
    },
    dialog: { showMessageBox: vi.fn(async () => ({ response: 0 })) },
  };
  return { e: e as unknown as AboutElectron, raw: e, appended, added };
}

describe('buildMetadata', () => {
  it('reads the commit from the packaged package.json', () => {
    const read = vi.fn(() => JSON.stringify({ version: '1.2.3', nrCommit: 'abc1234' }));
    expect(buildMetadata('1.2.3', '/app', read)).toEqual({ version: '1.2.3', commit: 'abc1234' });
    expect(read).toHaveBeenCalledWith(expect.stringMatching(/[\\/]app[\\/]package\.json$/));
  });

  it('reads the real file by default', () => {
    const dir = mkdtempSync(join(tmpdir(), 'about-'));
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ nrCommit: 'fedcba9' }));
    expect(buildMetadata('2.0.0', dir).commit).toBe('fedcba9');
  });

  it('says unknown when there is no commit or no file', () => {
    expect(buildMetadata('1.0.0', '/a', () => '{}').commit).toBe('unknown');
    expect(
      buildMetadata('1.0.0', '/a', () => {
        throw new Error('missing');
      }).commit,
    ).toBe('unknown');
  });
});

describe('aboutText', () => {
  it('names the app, version and commit', () => {
    expect(aboutText({ version: '1.2.3', commit: 'abc1234' })).toBe(
      'News reader\nVersion 1.2.3\nCommit abc1234',
    );
  });
});

describe('installAbout', () => {
  it('fills the macOS About panel with the version and commit', async () => {
    const { e, raw } = fakeElectron();
    await installAbout(e, 'darwin', () => JSON.stringify({ nrCommit: 'abc1234' }));
    expect(raw.app.setAboutPanelOptions).toHaveBeenCalledWith({
      applicationName: 'News reader',
      applicationVersion: '1.2.3',
      version: 'abc1234',
    });
    expect(raw.Menu.setApplicationMenu).not.toHaveBeenCalled();
  });

  it('adds Help > About on Windows that shows version and commit', async () => {
    const { e, raw, appended } = fakeElectron();
    await installAbout(e, 'win32', () => JSON.stringify({ nrCommit: 'abc1234' }));
    expect(appended).toHaveLength(1);
    expect(appended[0]?.label).toBe('About News reader');
    expect(raw.Menu.setApplicationMenu).toHaveBeenCalled();
    appended[0]?.click();
    expect(raw.dialog.showMessageBox).toHaveBeenCalledWith({
      type: 'info',
      title: 'About News reader',
      message: 'News reader',
      detail: 'Version 1.2.3\nCommit abc1234',
      buttons: ['OK'],
    });
  });

  it('leaves things alone when there is no menu', async () => {
    const none = fakeElectron({ menu: false });
    await installAbout(none.e, 'linux', () => '{}');
    expect(none.raw.Menu.setApplicationMenu).not.toHaveBeenCalled();
  });

  it('adds a Help menu with About when the menu has none (packaged builds)', async () => {
    const { e, raw, added } = fakeElectron({ help: false });
    await installAbout(e, 'win32', () => '{}');
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ label: 'Help', role: 'help' });
    const sub = added[0]?.submenu as { label: string; click: () => void }[];
    expect(sub[0]?.label).toBe('About News reader');
    sub[0]?.click();
    expect(raw.dialog.showMessageBox).toHaveBeenCalledWith(
      expect.objectContaining({ detail: 'Version 1.2.3\nCommit unknown' }),
    );
    expect(raw.Menu.setApplicationMenu).toHaveBeenCalled();
  });
});
