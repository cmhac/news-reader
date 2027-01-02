import { describe, expect, it } from 'vitest';
import { schemas } from '../src/index.js';

type Loose = { type?: string; additionalProperties?: boolean; 'x-db'?: { table: string } };

const TABLES = [
  'account_runs',
  'admins',
  'alert_devices',
  'approval_fetches',
  'bar_topics',
  'bluesky_accounts',
  'bluesky_follows',
  'followed_topics',
  'found_sites',
  'gmail_accounts',
  'gmail_sync_changes',
  'google_tokens',
  'ignored_domains',
  'invitations',
  'item_posts',
  'item_ranks',
  'item_routes',
  'item_section_topics',
  'item_topics',
  'items',
  'newsletter_bodies',
  'newsletter_featured_images',
  'newsletter_images',
  'newsletter_previews',
  'newsletter_senders',
  'newsletter_shares',
  'outlet_requests',
  'outlet_short_links',
  'pending_posts',
  'pipeline_errors',
  'reader_alerts',
  'reader_collection_items',
  'reader_collections',
  'reader_hidden_items',
  'reader_item_state',
  'reader_queue_items',
  'reader_saved_items',
  'reader_settings',
  'reader_sources',
  'reader_started_items',
  'shared_reads',
  'shared_stories',
  'short_link_services',
  'short_links',
  'signup_settings',
  'skipped_links',
  'source_accounts',
  'source_domains',
  'source_link_counts',
  'source_settings',
  'sources',
  'storage_cleanup',
  'story_group_fixes',
  'story_group_items',
  'story_group_sections',
  'story_groups',
  'story_pictures',
  'story_sharers',
  'suspensions',
  'topic_corrections',
  'topic_picks',
  'topic_settings',
  'topic_vectors',
  'topics',
  'trend_health',
  'trend_items',
  'trend_snapshot_names',
  'trend_snapshots',
  'trends',
  'worker_runs',
];

describe('schema set', () => {
  const all = Object.entries(schemas) as [string, Loose][];

  it('maps exactly the 69 tables of the contract', () => {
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
      'post-kind',
      'sender-status',
      'worker-run-status',
      'service',
      'error-triage-status',
      'theme',
      'account-evidence',
      'account-run-status',
      'alert-frequency',
      'alert-platform',
      'topic-model',
    ]) {
      expect(Object.keys(schemas)).toContain(name);
    }
  });

  it('has no schema of the feed pipeline that spec 018 removed', () => {
    for (const name of [
      'feed',
      'feed-kind',
      'feed-run',
      'feed-run-status',
      'enrichment-kind',
      'enrichment-queue-entry',
      'enrichment-status',
      'raw-item-news',
    ]) {
      expect(Object.keys(schemas)).not.toContain(name);
    }
    expect(Object.keys(schemas['item-news'].properties)).not.toContain('feed_id');
    expect(schemas['raw-item'].oneOf.map((branch) => branch.$ref)).toEqual([
      'raw-item-newsletter.schema.json',
      'raw-item-bluesky.schema.json',
    ]);
  });

  it('never gives the Google token schema a token field', () => {
    expect(Object.keys(schemas['google-token'].properties)).not.toContain('refresh_token');
  });
});
