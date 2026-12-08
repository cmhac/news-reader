import { describe, expect, it } from 'vitest';
import { isValid, schemaNames, schemas, validate } from '../src/index.js';

describe('validate', () => {
  it('returns the typed value for valid data', () => {
    const r = validate('platform', 'news');
    expect(r).toEqual({ ok: true, value: 'news' });
  });
  it('returns readable errors for invalid data', () => {
    const r = validate('source', { slug: 'Bad Slug' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.some((e) => e.includes('slug'))).toBe(true);
  });
  it('reports the root path for a whole-value error', () => {
    const r = validate('platform', 'tweet');
    expect(r).toEqual({ ok: false, errors: ['/ must be equal to one of the allowed values'] });
  });
  it('refuses a schema name that is not registered', () => {
    expect(() => isValid('nope' as never, {})).toThrow('Schema nope is not registered');
  });
  it('lists every schema', () => {
    expect(schemaNames).toEqual(Object.keys(schemas));
    expect(schemaNames).toContain('item-bluesky-repost');
  });
});
