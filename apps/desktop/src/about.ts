import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The app name shown in About (shell.ts APP_NAME, kept here to avoid a cycle). */
const NAME = 'News reader';

export interface BuildMetadata {
  version: string;
  commit: string;
}

interface MenuItemLike {
  role?: string;
  submenu?: { append: (item: unknown) => void } | null;
}

/** The parts of Electron the About entry uses, so tests can pass a fake. */
export interface AboutElectron {
  app: {
    getVersion: () => string;
    getAppPath: () => string;
    whenReady: () => Promise<unknown>;
    setAboutPanelOptions: (o: Record<string, string>) => void;
  };
  Menu: {
    getApplicationMenu: () => { items: MenuItemLike[]; append: (item: unknown) => void } | null;
    setApplicationMenu: (menu: unknown) => void;
  };
  MenuItem: new (o: Record<string, unknown>) => unknown;
  dialog: { showMessageBox: (o: Record<string, unknown>) => Promise<unknown> };
}

type Read = (path: string) => string;

/**
 * Version and commit of this build (spec 031, FR-009). Device builds write the commit as
 * `nrCommit` into the packaged package.json; a development run has none.
 */
export function buildMetadata(
  version: string,
  appPath: string,
  read: Read = (p) => readFileSync(p, 'utf8'),
): BuildMetadata {
  let commit = 'unknown';
  try {
    const meta = JSON.parse(read(join(appPath, 'package.json'))) as { nrCommit?: unknown };
    if (typeof meta.nrCommit === 'string' && meta.nrCommit) commit = meta.nrCommit;
  } catch {
    // No package.json to read: keep "unknown".
  }
  return { version, commit };
}

export const aboutText = (m: BuildMetadata): string =>
  `${NAME}\nVersion ${m.version}\nCommit ${m.commit}`;

/**
 * Makes the build's version and commit visible: the macOS About panel, or Help > About News
 * reader on Windows and Linux, where Electron's About panel has no build version field.
 */
export async function installAbout(
  electron: AboutElectron,
  platform: string,
  read?: Read,
): Promise<void> {
  const { app, Menu, MenuItem, dialog } = electron;
  const meta = buildMetadata(app.getVersion(), app.getAppPath(), read);
  await app.whenReady();
  if (platform === 'darwin') {
    app.setAboutPanelOptions({
      applicationName: NAME,
      applicationVersion: meta.version,
      version: meta.commit,
    });
    return;
  }
  const menu = Menu.getApplicationMenu();
  if (!menu) return;
  const about = {
    label: `About ${NAME}`,
    click: () =>
      void dialog.showMessageBox({
        type: 'info',
        title: `About ${NAME}`,
        message: NAME,
        detail: aboutText(meta).split('\n').slice(1).join('\n'),
        buttons: ['OK'],
      }),
  };
  // A packaged build's default menu has no Help menu, so add one when it is missing.
  const help = menu.items.find((i) => i.role === 'help')?.submenu;
  if (help) help.append(new MenuItem(about));
  else menu.append(new MenuItem({ label: 'Help', role: 'help', submenu: [about] }));
  Menu.setApplicationMenu(menu);
}
