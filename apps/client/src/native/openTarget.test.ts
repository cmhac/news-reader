import { describe, expect, it } from 'vitest';
import { openTarget } from './openTarget';

describe('openTarget (spec 029 data-model "Open target")', () => {
  it('keeps a new browser tab on the web, whatever the address', () => {
    expect(openTarget('web', 'https://www.tampabay.com/a')).toBe('tab');
    expect(openTarget('web', 'http://example.com/a')).toBe('tab');
  });

  it('opens https in the frame in the native apps', () => {
    expect(openTarget('native', 'https://www.tampabay.com/a')).toBe('frame');
  });

  it('hands http and other schemes to the system in the native apps (clarify Q4)', () => {
    expect(openTarget('native', 'http://example.com/a')).toBe('system');
    expect(openTarget('native', 'mailto:someone@example.com')).toBe('system');
  });

  it('opens nothing for a missing or broken address', () => {
    expect(openTarget('native', '')).toBe('none');
    expect(openTarget('web', 'not a url')).toBe('none');
    expect(openTarget('native', undefined)).toBe('none');
  });
});
