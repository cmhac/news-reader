import { describe, expect, it } from 'vitest';
import { SHORT_TOPICS } from './shortTopics';
import { topicHeading } from './topicHeading';

describe('topicHeading', () => {
  const short = SHORT_TOPICS[0]!;

  it('names a short topic at once', () => {
    expect(topicHeading(short.id, null)).toBe(short.name);
  });

  it('has no words while the topic names are on their way', () => {
    expect(topicHeading('15000000', null)).toBeNull();
  });

  it('reads the name from the bar', () => {
    expect(topicHeading('15000000', { name: () => 'Sport' })).toBe('Sport');
  });

  it('never shows a bare code', () => {
    expect(topicHeading('99999999', { name: (t) => t })).toBe('Topic');
    expect(topicHeading('facet:unknown', { name: (t) => t })).toBe('Topic');
  });
});
