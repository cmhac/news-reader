import type { FeedEntry } from '@news-reader/contracts';
import { describe, expect, it } from 'vitest';
import { demoPicks } from './demoTopics';

// AI (20001298) sits inside Science and tech (13000000).
const AI = ['13000000', '20001298'];
const OTHER = ['13000000'];

const rows = (...topics: string[][]) =>
  topics.map((t, i) => ({ id: String(i), topics: t }) as unknown as FeedEntry);
const mains = (entries: FeedEntry[], followed: string[] = []) =>
  demoPicks(entries, followed)
    .filter((p) => p.kind === 'main')
    .map((p) => p.topic);

describe('demoPicks', () => {
  it('leaves out a main topic its specific topics hold two thirds of (spec 142)', () => {
    expect(mains(rows(AI, AI, OTHER))).toEqual([]);
  });

  it('keeps it below two thirds', () => {
    expect(mains(rows(AI, OTHER))).toEqual(['13000000']);
  });

  it('keeps a main topic the reader follows', () => {
    expect(mains(rows(AI, AI, OTHER), ['13000000'])).toEqual(['13000000']);
  });

  it('counts a followed topic only while it is among the ten in the bar', () => {
    const ten = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    expect(mains(rows(AI), [...ten, 'ai'])).toEqual(['13000000']);
    expect(mains(rows(AI), ['ai'])).toEqual([]);
  });
});
