import { describe, expect, it } from 'vitest';
import { buildInfo, formatInfo } from '../../src/device-build/version.js';

const sha = '0123456789abcdef0123456789abcdef01234567';

describe('buildInfo', () => {
  it('takes the version from a v* tag', () => {
    const i = buildInfo({ ref: 'refs/tags/v1.2.3', sha, run: 7, updatable: true });
    expect(i).toMatchObject({
      version: '1.2.3',
      tag: 'v1.2.3',
      channel: 'release',
      prerelease: false,
      buildNumber: 7,
      sha7: '0123456',
      updatable: true,
    });
    expect(i.files).toEqual({
      mac: 'News-reader-1.2.3-0123456-mac-universal.dmg',
      windows: 'News-reader-1.2.3-0123456-windows-x64-setup.exe',
      android: 'News-reader-1.2.3-0123456-android.apk',
    });
  });

  it('marks a hyphenated tag as a pre-release', () => {
    const i = buildInfo({ ref: 'refs/tags/v0.0.0-test.1', sha, run: 1, updatable: true });
    expect(i.version).toBe('0.0.0-test.1');
    expect(i.prerelease).toBe(true);
    expect(i.channel).toBe('test');
  });

  it('puts a vX.Y.Z-dev.N tag in the dev channel', () => {
    const i = buildInfo({ ref: 'refs/tags/v0.3.0-dev.2', sha, run: 9, updatable: true });
    expect(i).toMatchObject({ version: '0.3.0-dev.2', channel: 'dev', prerelease: true });
    expect(buildInfo({ ref: 'refs/tags/v0.3.0-dev', sha, run: 9, updatable: true }).channel).toBe(
      'test',
    );
  });

  it('gives manual runs a run version from the run number', () => {
    const i = buildInfo({ ref: 'refs/heads/main', sha, run: 42, updatable: false });
    expect(i.version).toBe('0.0.0-run.42');
    expect(i.tag).toBe('');
    expect(i.channel).toBe('manual');
    expect(i.prerelease).toBe(true);
    expect(i.files.android).toBe('News-reader-0.0.0-run.42-0123456-android-not-updatable.apk');
  });

  it('rejects a tag that is not semver', () => {
    expect(() => buildInfo({ ref: 'refs/tags/v1', sha, run: 1, updatable: true })).toThrow(
      /vMAJOR\.MINOR\.PATCH/,
    );
  });

  it('rejects a run number below 1 and a short commit', () => {
    expect(() => buildInfo({ ref: 'refs/heads/x', sha, run: 0, updatable: true })).toThrow(
      /run number/,
    );
    expect(() => buildInfo({ ref: 'refs/heads/x', sha: 'abc', run: 1, updatable: true })).toThrow(
      /commit/,
    );
  });
});

describe('formatInfo', () => {
  it('prints key=value lines', () => {
    const lines = formatInfo(buildInfo({ ref: 'refs/tags/v1.0.0', sha, run: 3, updatable: true }));
    expect(lines).toContain('version=1.0.0');
    expect(lines).toContain('build_number=3');
    expect(lines).toContain('updatable=true');
    expect(lines).toContain('file_mac=News-reader-1.0.0-0123456-mac-universal.dmg');
    expect(lines).toContain('prerelease=false');
    expect(lines).toContain('tag=v1.0.0');
    expect(lines).toContain('channel=release');
  });
});
