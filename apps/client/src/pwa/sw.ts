import { listen, type ShellManifest, type WorkerScope } from './swCore';

/** The build puts the version and file list on the worker's global before this runs (swPlugin.ts). */
export const MANIFEST_KEY = '__NR_SW_MANIFEST__';

const scope = self as unknown as WorkerScope & { [MANIFEST_KEY]?: ShellManifest };
listen(scope, scope[MANIFEST_KEY] ?? { version: 'dev', files: [] });
