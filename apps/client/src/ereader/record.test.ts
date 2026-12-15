import { afterEach, describe, expect, it } from 'vitest';
import { EREADER_KEY, readRecord, writeRecord } from './record';

const refusing = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('SecurityError');
  },
};

afterEach(() => localStorage.clear());

describe('E-reader switch record', () => {
  it('is absent until written, then on or done', () => {
    expect(readRecord(localStorage)).toBeNull();
    writeRecord(localStorage, 'on');
    expect(localStorage.getItem(EREADER_KEY)).toBe('on');
    expect(readRecord(localStorage)).toBe('on');
    writeRecord(localStorage, 'done');
    expect(readRecord(localStorage)).toBe('done');
  });

  it('ignores anything else and survives refused or missing storage', () => {
    localStorage.setItem(EREADER_KEY, 'maybe');
    expect(readRecord(localStorage)).toBeNull();
    expect(readRecord(refusing)).toBeNull();
    expect(readRecord(null)).toBeNull();
    expect(() => writeRecord(refusing, 'on')).not.toThrow();
    expect(() => writeRecord(null, 'on')).not.toThrow();
  });
});
