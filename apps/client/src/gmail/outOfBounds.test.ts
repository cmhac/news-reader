import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OUT_OF_BOUNDS_QUERY } from './outOfBounds';

// The worker's own tests read the same file (services/gmail/newsletters/tests/test_nl_rules.py).
const fixture = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../../services/gmail/newsletters/tests/fixtures/out-of-bounds.json'),
    'utf8',
  ),
) as { query: string; labels: string[] };

describe('out-of-bounds mail rule shared with the Gmail worker (spec 091)', () => {
  it('matches the shared fixture', () => {
    expect(OUT_OF_BOUNDS_QUERY).toBe(fixture.query);
  });

  it('leaves out every out-of-bounds folder', () => {
    for (const label of fixture.labels) {
      expect(OUT_OF_BOUNDS_QUERY).toContain(`-in:${label.toLowerCase()}`);
    }
  });
});
