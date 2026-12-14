import { describe, expect, it } from 'vitest';
import { checkBranchName } from '../src/spec-check.js';
import { isSpecRootReadme, withoutSpecReadmes } from '../src/spec-paths.js';

describe('isSpecRootReadme', () => {
  it('matches only a spec folder root README.md', () => {
    expect(isSpecRootReadme('specs/040-gmail-labels-sync/README.md')).toBe(true);
    expect(isSpecRootReadme('specs/1000-big/README.md')).toBe(true);
    expect(isSpecRootReadme('specs/040-gmail-labels-sync/design/README.md')).toBe(false);
    expect(isSpecRootReadme('specs/040-gmail-labels-sync/spec.md')).toBe(false);
    expect(isSpecRootReadme('README.md')).toBe(false);
    expect(isSpecRootReadme('specs/README.md')).toBe(false);
  });
});

describe('withoutSpecReadmes', () => {
  it('drops root READMEs and keeps everything else in order', () => {
    expect(
      withoutSpecReadmes([
        'specs/040-a/README.md',
        'specs/051-b/spec.md',
        'specs/040-a/design/README.md',
      ]),
    ).toEqual(['specs/051-b/spec.md', 'specs/040-a/design/README.md']);
  });
});

describe('both gates share the rule', () => {
  it('the branch check ignores the same README the helper drops', () => {
    const changed = ['specs/051-b/spec.md', 'specs/040-a/README.md'];
    expect(withoutSpecReadmes(changed)).toEqual(['specs/051-b/spec.md']);
    expect(checkBranchName('051-b', changed)).toBeNull();
  });
});
