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

describe('scheduler cron jobs in render.yaml (spec 014)', () => {
  for (const env of ['dev', 'prod']) {
    // Other worker features add their own cron jobs (spec 016: gmail-newsletters-*); this suite owns the scheduler's.
    const services = ((environments.find((e) => e.name === env)?.services ?? []) as Loose[]).filter(
      (s) => String(s.name).startsWith('news-'),
    );

    it(`${env} has an ingest and an enrich cron job every 10 minutes`, () => {
      expect(services.map((s) => s.name).sort()).toEqual([
        `news-enrich-${env}`,
        `news-ingest-${env}`,
      ]);
      for (const service of services) {
        expect(service.type).toBe('cron');
        expect(service.schedule).toBe('*/10 * * * *');
        expect(service.envVars).toContainEqual({ fromGroup: `news-reader-${env}-env` });
      }
    });

    it(`${env} jobs run the matching scheduler command`, () => {
      const start = (name: string) => services.find((s) => s.name === name)?.startCommand;
      expect(start(`news-ingest-${env}`)).toMatch(/news_reader_scheduler ingest$/);
      expect(start(`news-enrich-${env}`)).toMatch(/news_reader_scheduler enrich$/);
    });

    it(`${env} jobs carry no secret value`, () => {
      for (const service of services) {
        for (const v of service.envVars as Loose[]) {
          if (v.key) expect(secretNames).not.toContain(v.key);
        }
      }
    });
  }
});
