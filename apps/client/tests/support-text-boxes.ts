import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Inputs nobody types into, so no keyboard opens (matches src/native/keyboardSpace.ts). */
export const NOT_TYPED_INTO = [
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'radio',
  'range',
  'reset',
  'submit',
];

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const FOLDERS = ['apps/client/src', 'packages'];

/** Ways of making a text box that the count below would not see. */
const UNSEEN =
  /<Ion(Input|Textarea|Searchbar)\b|contentEditable|createElement\(\s*['"](input|textarea)['"]/;

/** A textarea that is never put on the page: it only decodes "&amp;" and the like. */
const NEVER_SHOWN = ['apps/client/src/gmail/approvalFetch/preview.ts'];

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (['node_modules', 'dist', 'coverage', 'tests'].includes(entry.name)) return [];
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** How many text boxes one source file's code has. */
export function countTextBoxes(code: string): number {
  const tags = code.match(/<(input|textarea)(?=[\s/>])[\s\S]*?\/>/g) ?? [];
  return tags.filter((tag) => {
    const type = /\stype="([a-z]+)"/.exec(tag)?.[1];
    return !type || !NOT_TYPED_INTO.includes(type);
  }).length;
}

/** Every source file with a text box, and how many it has. */
export function findTextBoxes(): [string, number][] {
  return FOLDERS.flatMap((folder) => sourceFiles(join(ROOT, folder))).flatMap((path) => {
    const code = readFileSync(path, 'utf8');
    const file = relative(ROOT, path).split('\\').join('/');
    if (UNSEEN.test(code) && !NEVER_SHOWN.includes(file))
      throw new Error(
        `${file} makes a text box in a way the keyboard check cannot see. Use <input> or <textarea>, ` +
          'or teach apps/client/tests/support-text-boxes.ts about it.',
      );
    const count = countTextBoxes(code);
    return count ? [[file, count] as [string, number]] : [];
  });
}
