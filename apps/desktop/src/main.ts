import electron from 'electron';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type AboutElectron, installAbout } from './about.js';
import { createShell, type ElectronLike } from './shell.js';

// Entry point: everything testable lives in shell.ts and rules.ts.
void createShell(electron as unknown as ElectronLike, {
  env: process.env,
  here: dirname(fileURLToPath(import.meta.url)),
  platform: process.platform,
  resourcesPath: process.resourcesPath,
  argv: process.argv,
  defaultApp: Boolean(process.defaultApp),
  execPath: process.execPath,
});

// Spec 031: show the build's version and commit in About.
void installAbout(electron as unknown as AboutElectron, process.platform);
