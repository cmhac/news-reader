import { describe, expect, it } from 'vitest';
import { canFollow, codesOf, SHORT_TOPICS, shortTopic } from './shortTopics';

describe('short topics (spec 121)', () => {
  it('names topics over one or more codes, and leaves every other code as it is', () => {
    expect(SHORT_TOPICS.length).toBeGreaterThan(40);
    expect(shortTopic('ai')?.name).toBe('AI');
    expect(codesOf('immigration')).toEqual(['20000634', '20000771']);
    expect(codesOf('20000634')).toEqual(['20000634']);
  });

  it('lets readers follow the short list and main topics only', () => {
    expect(canFollow('ai', false)).toBe(true);
    expect(canFollow('15000000', true)).toBe(true);
    expect(canFollow('20000634', false)).toBe(false);
  });
});
