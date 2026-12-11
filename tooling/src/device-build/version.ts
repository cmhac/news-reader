/**
 * Release channel (spec 031, Dec 10 amendment): `release` for a plain vX.Y.Z tag (the full
 * release), `dev` for a vX.Y.Z-dev.N tag (pre-release that catches problems early), `test` for any
 * other hyphenated tag, `manual` for a run started by hand.
 */
export type Channel = 'release' | 'dev' | 'test' | 'manual';

/** Version, build number and file names for one device-build run (spec 031, data-model BuildInfo). */
export interface BuildInfo {
  version: string;
  tag: string;
  channel: Channel;
  prerelease: boolean;
  buildNumber: number;
  sha7: string;
  updatable: boolean;
  files: { mac: string; windows: string; android: string };
}

export interface BuildInput {
  ref: string;
  sha: string;
  run: number;
  updatable: boolean;
}

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/;
const TAG_PREFIX = 'refs/tags/';
const DEV_LABEL = /-dev\.(0|[1-9]\d*)$/;

function channelOf(tag: string, version: string): Channel {
  if (!tag) return 'manual';
  if (!version.includes('-')) return 'release';
  return DEV_LABEL.test(version) ? 'dev' : 'test';
}

export function buildInfo(i: BuildInput): BuildInfo {
  if (!Number.isInteger(i.run) || i.run < 1) {
    throw new Error(`the run number must be a whole number of 1 or more, got ${i.run}`);
  }
  if (!/^[0-9a-f]{7,40}$/.test(i.sha)) {
    throw new Error(`the commit must be a hex SHA of at least 7 characters, got "${i.sha}"`);
  }
  let tag = '';
  let version = `0.0.0-run.${i.run}`;
  if (i.ref.startsWith(`${TAG_PREFIX}v`)) {
    tag = i.ref.slice(TAG_PREFIX.length);
    version = tag.slice(1);
    if (!SEMVER.test(version)) {
      throw new Error(
        `tag "${tag}" is not a version: use vMAJOR.MINOR.PATCH, optionally with -label (v0.1.0, v0.1.0-dev.1)`,
      );
    }
  }
  const sha7 = i.sha.slice(0, 7);
  const stem = `News-reader-${version}-${sha7}`;
  return {
    version,
    tag,
    channel: channelOf(tag, version),
    prerelease: version.includes('-'),
    buildNumber: i.run,
    sha7,
    updatable: i.updatable,
    files: {
      mac: `${stem}-mac-universal.dmg`,
      windows: `${stem}-windows-x64-setup.exe`,
      android: `${stem}-android${i.updatable ? '' : '-not-updatable'}.apk`,
    },
  };
}

/** `key=value` lines for $GITHUB_OUTPUT and the log. */
export function formatInfo(info: BuildInfo): string[] {
  return [
    `version=${info.version}`,
    `tag=${info.tag}`,
    `channel=${info.channel}`,
    `prerelease=${info.prerelease}`,
    `build_number=${info.buildNumber}`,
    `sha7=${info.sha7}`,
    `updatable=${info.updatable}`,
    `file_mac=${info.files.mac}`,
    `file_windows=${info.files.windows}`,
    `file_android=${info.files.android}`,
  ];
}
