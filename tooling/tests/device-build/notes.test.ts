import { describe, expect, it } from 'vitest';
import { releaseNotes } from '../../src/device-build/notes.js';
import { buildInfo } from '../../src/device-build/version.js';

const sha = '0123456789abcdef0123456789abcdef01234567';

describe('releaseNotes', () => {
  it('lists the files, commit, runbook and iOS note', () => {
    const info = buildInfo({ ref: 'refs/tags/v1.0.0', sha, run: 2, updatable: true });
    const md = releaseNotes(info, sha, 'cmhac/news-reader');
    expect(md).toContain('News reader 1.0.0');
    expect(md).toContain('`0123456`');
    expect(md).toContain(
      'https://github.com/cmhac/news-reader/blob/0123456789abcdef0123456789abcdef01234567/docs/setup/install-on-devices.md',
    );
    expect(md).toContain(info.files.mac);
    expect(md).toContain(info.files.windows);
    expect(md).toContain(info.files.android);
    expect(md).toContain('pnpm native:ios:device');
    expect(md).not.toContain('not updatable');
    expect(md).toContain('Channel: **release**');
  });

  it('names the channel of every kind of build', () => {
    const note = (ref: string) =>
      releaseNotes(buildInfo({ ref, sha, run: 2, updatable: true }), sha, 'o/r');
    expect(note('refs/tags/v0.3.0-dev.1')).toContain('Channel: **dev** (pre-release)');
    expect(note('refs/tags/v0.0.0-test.1')).toContain('Channel: **test**');
    expect(note('refs/heads/main')).toContain('Channel: **manual**');
  });

  it('warns when the APK cannot update', () => {
    const info = buildInfo({ ref: 'refs/heads/main', sha, run: 2, updatable: false });
    expect(releaseNotes(info, sha, 'o/r')).toContain('not updatable');
  });
});
