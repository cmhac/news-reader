import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Spec 018 (SC-009): the RSS and sitemap poller, the Open Graph enricher and the scheduler that ran
// them are gone. This guard fails if any of their package names, job names or database objects comes
// back anywhere in the repository.
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const RETIRED = [
  'news_reader_news_fetchers',
  'news_reader_enrichment',
  'news_reader_scheduler',
  'news-enrich',
  'enrichment_queue',
  'claim_due_feeds',
  'feed_runs',
];

// The only places that may still name them:
const ALLOWED: ((file: string) => boolean)[] = [
  // history that cannot be rewritten: the specs and the migrations that created and removed them
  (f) => f.startsWith('specs/'),
  (f) => f.startsWith('supabase/migrations/'),
  // the tests that prove they are gone, and the old-shape fixture one of them loads
  (f) => f === 'supabase/tests/database/14_remove_feed_pipeline.test.sql',
  (f) => f === 'packages/contracts/tests/remove-feed-pipeline.test.ts',
  (f) => f === 'packages/contracts/tests/fixtures-db/pre-018-feed-pipeline.sql',
  // this list
  (f) => f === 'tooling/tests/retired-pipeline.test.ts',
];

const BINARY = /\.(png|jpe?g|gif|webp|ico|pdf|mp4|woff2?|ttf|otf|zip|gz)$/i;

function trackedFiles(): string[] {
  const out = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    {
      cwd: REPO,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  return out.split('\0').filter(Boolean);
}

function read(file: string): string {
  try {
    return readFileSync(join(REPO, file), 'utf8');
  } catch {
    return ''; // deleted in the working tree but still in the index
  }
}

describe('the old poller, enricher and scheduler stay removed (spec 018, SC-009)', () => {
  const files = trackedFiles().filter((f) => !BINARY.test(f) && !ALLOWED.some((ok) => ok(f)));

  it('scans the repository', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files).toContain('render.yaml');
    expect(files).toContain('pyproject.toml');
    expect(files).toContain('uv.lock');
  });

  it.each(RETIRED)('nothing outside the history names %s', (name) => {
    const hits = files.filter((f) => read(f).includes(name));
    expect(hits, `remove ${name} from these files`).toEqual([]);
  });

  it('their package folders are gone', () => {
    const left = trackedFiles().filter(
      (f) =>
        (f.startsWith('services/news/fetchers/') ||
          f.startsWith('services/enrichment/') ||
          f.startsWith('services/scheduler/')) &&
        read(f) !== '',
    );
    expect(left).toEqual([]);
  });
});
