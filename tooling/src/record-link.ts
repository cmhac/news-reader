import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatFailure } from './message.js';
import { MANIFEST_PATH, type Manifest } from './recording-check.js';
import { isArtifactLink } from './recording-link.js';

/** `pnpm record:link <url>`: store the published artifact link in the local manifest. No network. */
export async function main(args: string[], root = '.'): Promise<number> {
  const url = args[0]?.trim() ?? '';
  const path = join(root, MANIFEST_PATH);
  if (!existsSync(path)) {
    console.error(
      formatFailure({
        check: 'record:link: there is no recording manifest',
        reproduce: 'pnpm record:link <artifact link>',
        fix: [
          'Record first: pnpm record:ui <changed flow>',
          'Publish the bundle, then run this again.',
        ],
        doNot: ['hand-write .recordings/manifest.json'],
      }),
    );
    return 1;
  }
  if (!isArtifactLink(url)) {
    console.error(
      formatFailure({
        check: 'record:link: not a claude.ai artifact link',
        reproduce: 'pnpm record:link https://claude.ai/artifact/<id>',
        fix: ['Pass the link the artifact publish returned, exactly, as the only argument.'],
        doNot: ['pass a link to anything but the recording artifact'],
      }),
    );
    return 1;
  }
  const manifest: Manifest = JSON.parse(readFileSync(path, 'utf8'));
  writeFileSync(path, JSON.stringify({ ...manifest, artifactLink: url }, null, 2) + '\n');
  console.log(`Recorded the artifact link for ${manifest.commit.slice(0, 8)}: ${url}`);
  return 0;
}
/* v8 ignore start */
if (process.argv[1]?.endsWith('record-link.ts')) process.exit(await main(process.argv.slice(2)));
/* v8 ignore stop */
