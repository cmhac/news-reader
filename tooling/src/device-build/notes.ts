import type { BuildInfo, Channel } from './version.js';

/** One line per channel for the notes (spec 031, Dec 10 amendment). */
const CHANNEL_NOTE: Record<Channel, string> = {
  release:
    'Channel: **release** (full release). It uses the dev settings until the prod environment exists (phase 4).',
  dev: 'Channel: **dev** (pre-release). It points at the dev environment and is for catching problems before a full release.',
  test: 'Channel: **test** (pre-release, for trying the build workflow). It points at the dev environment.',
  manual: 'Channel: **manual** (a run started by hand). It points at the dev environment.',
};

/** Release notes for a device-build release (spec 031, FR-003). */
export function releaseNotes(info: BuildInfo, sha: string, repo: string): string {
  const runbook = `https://github.com/${repo}/blob/${sha}/docs/setup/install-on-devices.md`;
  const lines = [
    `## News reader ${info.version}`,
    '',
    `Built from commit \`${info.sha7}\` (build ${info.buildNumber}) with the dev environment's settings.`,
    '',
    CHANNEL_NOTE[info.channel],
    '',
    `Install steps for every device: [install runbook](${runbook}).`,
    '',
    '| Device | File |',
    '|---|---|',
    `| Mac (Apple silicon and Intel) | \`${info.files.mac}\` |`,
    `| Windows (x64) | \`${info.files.windows}\` |`,
    `| Android | \`${info.files.android}\` |`,
    `| iPhone | build on your Mac: \`pnpm native:ios:device\` (see the runbook) |`,
  ];
  if (!info.updatable) {
    lines.push(
      '',
      '> **This APK is not updatable**: it was signed with a one-off key because the Android signing secrets are not set. Uninstall any earlier News reader before installing it.',
    );
  }
  return `${lines.join('\n')}\n`;
}
