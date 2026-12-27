import { describe, expect, it } from 'vitest';
import { letterTopics } from './letterTopics';
import { letter } from '../../tests/entries';

const POLITICS = '11000000';
const HEALTH = '07000000';
const SPORT = '15000000';
const topics = [
  { topic: HEALTH, busy: false, followed: true },
  { topic: POLITICS, busy: false, followed: false },
];
const n = letter('n', 1, [HEALTH, POLITICS, SPORT]);
const part = (code: string, weight: number, itemId = 'n') => ({ itemId, codes: [code], weight });
const topicOf = (parts: ReturnType<typeof part>[], entry = n) =>
  letterTopics([entry], parts, topics)(entry);

describe('letterTopics', () => {
  it('is the topic that covers most of the issue', () => {
    expect(topicOf([part(HEALTH, 0.4), part(POLITICS, 0.3), part(POLITICS, 0.3)])).toBe(POLITICS);
    expect(topicOf([part(HEALTH, 0.4), part(POLITICS, 0.9, 'other')])).toBe(HEALTH);
  });

  it('is the followed topic on a tie', () => {
    expect(topicOf([part(POLITICS, 0.5), part(HEALTH, 0.5)])).toBe(HEALTH);
    expect(topicOf([part(SPORT, 0.5), part(HEALTH, 0.5)])).toBe(HEALTH);
  });

  it('is none when most of the issue is about something without a section', () => {
    expect(topicOf([part(SPORT, 0.6), part(HEALTH, 0.4)])).toBeNull();
  });

  it('goes by the newsletter’s own topics without parts, or after the reader moved it', () => {
    expect(topicOf([])).toBe(HEALTH);
    expect(topicOf([part(HEALTH, 1)], letter('n', 1, [POLITICS]))).toBe(POLITICS);
    expect(topicOf([], letter('n', 1))).toBeNull();
    expect(letterTopics([], [], topics)(n)).toBeNull();
  });
});
