import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { loadRequiredEnv } from '../../src/deploy/required-env.js';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
type Loose = ReturnType<typeof parse>;
const blueprint = parse(readFileSync(join(REPO, 'render.yaml'), 'utf8')) as Loose;
const environments = blueprint.projects[0].environments as Loose[];
const secretNames = loadRequiredEnv(REPO)
  .filter((v) => v.kind === 'secret')
  .map((v) => v.name);

describe('news ingest cron job in render.yaml (spec 018)', () => {
  for (const env of ['dev', 'prod']) {
    // Other worker features add their own cron jobs (spec 016: gmail-newsletters-*); this suite owns the news job.
    const services = ((environments.find((e) => e.name === env)?.services ?? []) as Loose[]).filter(
      (s) => String(s.name).startsWith('news-'),
    );

    it(`${env} has one news job, the Bluesky ingest, every 10 minutes`, () => {
      expect(services.map((s) => s.name)).toEqual([`news-ingest-${env}`]);
      const [service] = services;
      expect(service.type).toBe('cron');
      expect(service.schedule).toBe('*/10 * * * *');
      expect(service.envVars).toContainEqual({ fromGroup: `news-reader-${env}-env` });
    });

    it(`${env} builds and runs the Bluesky ingest package`, () => {
      const [service] = services;
      expect(service.buildCommand).toMatch(/--package news-reader-news-bluesky$/);
      expect(service.startCommand).toBe('.venv/bin/python -m news_reader_news_bluesky ingest');
    });

    it(`${env} job carries no secret value`, () => {
      for (const v of services[0].envVars as Loose[]) {
        if (v.key) expect(secretNames).not.toContain(v.key);
      }
    });
  }

  it('no service of the old poller or enricher is left in the blueprint', () => {
    const text = readFileSync(join(REPO, 'render.yaml'), 'utf8');
    expect(text).not.toMatch(/enrich|scheduler|fetchers/);
  });
});
