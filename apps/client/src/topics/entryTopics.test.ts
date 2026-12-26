import { describe, expect, it } from 'vitest';
import { inTopic, othersOf, topicsOf } from './entryTopics';

describe('entry topic helpers', () => {
  it('treats an unlabelled entry as having no topics and no story', () => {
    expect(topicsOf({})).toEqual([]);
    expect(othersOf({})).toBe(0);
    expect(inTopic({}, '11000000')).toBe(false);
  });

  it('matches every entry when no topic is picked, and labelled entries by code', () => {
    expect(inTopic({}, null)).toBe(true);
    expect(inTopic({ topics: ['11000000'] }, '11000000')).toBe(true);
    expect(inTopic({ topics: ['11000000'] }, '15000000')).toBe(false);
    expect(inTopic({ topics: ['11000000', '20000771'] }, 'immigration')).toBe(true);
    expect(inTopic({ topics: ['11000000'] }, 'immigration')).toBe(false);
    expect(othersOf({ story_others: 2 })).toBe(2);
  });
});
