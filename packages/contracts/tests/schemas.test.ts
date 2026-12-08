import { describe, expect, it } from 'vitest';
import { schemas } from '../src/index.js';

type Loose = { type?: string; additionalProperties?: boolean; 'x-db'?: { table: string } };

const TABLES = [
  'bluesky_accounts',
  'bluesky_follows',
  'enrichment_queue',
  'feed_runs',
  'feeds',
  'gmail_accounts',
  'google_tokens',
  'items',
  'newsletter_bodies',
  'newsletter_images',
  'newsletter_senders',
  'pipeline_errors',
  'reader_item_state',
  'reader_settings',
  'reader_sources',
  'sources',
  'storage_cleanup',
  'worker_runs',
];

describe('schema set', () => {
  const all = Object.entries(schemas) as [string, Loose][];

  it('maps exactly the 18 tables of data-model.md', () => {
    const tables = new Set(all.map(([, s]) => s['x-db']?.table).filter(Boolean));
    expect([...tables].sort()).toEqual(TABLES);
  });

  it('forbids additional properties on every object schema', () => {
    const open = all.filter(([, s]) => s.type === 'object' && s.additionalProperties !== false);
    expect(open.map(([name]) => name)).toEqual([]);
  });

  it('has a schema for every enumeration listed in data-model.md', () => {
    for (const name of [
      'platform',
      'feed-kind',
      'post-kind',
      'sender-status',
      'feed-run-status',
      'worker-run-status',
      'service',
      'enrichment-kind',
      'enrichment-status',
      'error-triage-status',
      'theme',
    ]) {
      expect(Object.keys(schemas)).toContain(name);
    }
  });

  it('never gives the Google token schema a token field', () => {
    expect(Object.keys(schemas['google-token'].properties)).not.toContain('refresh_token');
  });
});
