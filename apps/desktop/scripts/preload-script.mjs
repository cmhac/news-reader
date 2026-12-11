// Spec 029: Electron runs a sandboxed preload as a plain script, but tsc marks every file in this
// ESM package as a module and ends dist/preload.js with `export {};`. Drop that line, and fail
// the build if the preload has any other module syntax.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../dist/preload.js', import.meta.url);
const text = readFileSync(file, 'utf8').replace(/^export \{\};\s*$/m, '');
if (/^\s*(import|export)\b/m.test(text)) {
  console.error('dist/preload.js must be a plain script: no import or export.');
  process.exit(1);
}
writeFileSync(file, text);
