import type { BuildInfo } from './version.js';

/** Release notes for a device-build release (spec 031, FR-003). */
export function releaseNotes(info: BuildInfo, sha: string, repo: string): string {
  const runbook = `https://github.com/${repo}/blob/${sha}/docs/setup/install-on-devices.md`;
  const lines = [
    `## News reader ${info.version}`,
    '',
    `Built from commit \`${info.sha7}\` (build ${info.buildNumber}) with the dev environment's settings.`,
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
