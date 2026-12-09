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

describe('Gmail newsletter cron job in render.yaml (spec 016)', () => {
  for (const env of ['dev', 'prod']) {
    const services = (environments.find((e) => e.name === env)?.services ?? []) as Loose[];
    const job = services.find((s) => s.name === `gmail-newsletters-${env}`) as Loose;

    it(`${env} runs gmail-newsletters every 10 minutes from the ${env} group`, () => {
      expect(job).toBeDefined();
      expect(job.type).toBe('cron');
      expect(job.schedule).toBe('*/10 * * * *');
      expect(job.envVars).toContainEqual({ fromGroup: `news-reader-${env}-env` });
    });

    it(`${env} builds only the newsletter package and runs one pass`, () => {
      expect(job.buildCommand).toMatch(/--package news-reader-gmail-newsletters$/);
      expect(job.startCommand).toMatch(/-m news_reader_gmail_newsletters run$/);
    });

    it(`${env} job carries no secret value`, () => {
      for (const v of job.envVars as Loose[]) {
        if (v.key) expect(secretNames).not.toContain(v.key);
      }
    });
  }
});
