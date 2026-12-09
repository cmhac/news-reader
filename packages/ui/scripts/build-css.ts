import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildFormattedCss } from '../src/tokens/build-css';

const file = fileURLToPath(new URL('../src/tokens/tokens.css', import.meta.url));
writeFileSync(file, await buildFormattedCss(file));
