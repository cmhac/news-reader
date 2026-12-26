// Checks that every contract schema with an `x-db.table` matches its Supabase table: each schema
// property is a column, each required property is a column the database fills or demands, and
// nullability agrees. In the other direction, every public table has a schema. Run with `pnpm --filter @news-reader/contracts test:db` against the local stack.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import shortTopics from '../data/short-topics.json' with { type: 'json' };
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const schemaDir = join(here, '..', 'schemas');

interface Schema {
  title: string;
  'x-db'?: { table: string };
  required?: string[];
  properties?: Record<string, { type?: string | string[] }>;
}
interface Column {
  column_name: string;
  is_nullable: 'YES' | 'NO';
  column_default: string | null;
  is_generated: string;
}

// The local Supabase stack's fixed development login; hosted databases are never reached from here.
const client = new pg.Client({
  host: process.env.PGHOST ?? '127.0.0.1',
  port: Number(process.env.PGPORT ?? 54322),
  user: process.env.PGUSER ?? 'postgres',
  password: process.env.PGPASSWORD ?? 'postgres',
  database: process.env.PGDATABASE ?? 'postgres',
});

const schemas = readdirSync(schemaDir)
  .filter((f) => f.endsWith('.schema.json'))
  .map((f) => ({ file: f, schema: JSON.parse(readFileSync(join(schemaDir, f), 'utf8')) as Schema }))
  .filter((s) => s.schema['x-db']);

beforeAll(async () => {
  await client.connect();
});
afterAll(async () => {
  await client.end();
});

describe('contract schemas match Supabase tables', () => {
  it('finds the table-backed schemas', () => {
    expect(schemas.length).toBeGreaterThanOrEqual(21);
  });

  // The app and the database each hold the short topic list (spec 121); they must agree.
  it('bar_topics holds data/short-topics.json and the main topics', async () => {
    const { rows } = await client.query(
      `select id, name, codes, main_code as main, inside from public.bar_topics where not is_main`,
    );
    const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
    const list = shortTopics.map(({ id, name, codes, main, inside }) => ({
      id,
      name,
      codes,
      main,
      inside,
    }));
    expect(rows.sort(byId)).toEqual(list.sort(byId));
  });

  // A migration must not add a table the contract does not describe (spec 021, FR-012).
  it('every public table has a contract schema', async () => {
    const { rows } = await client.query<{ table_name: string }>(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`,
    );
    const described = new Set(schemas.map((s) => s.schema['x-db']!.table));
    const missing = rows.map((r) => r.table_name).filter((t) => !described.has(t));
    expect(missing, 'public tables with no contract schema (add one with x-db.table)').toEqual([]);
  });

  for (const { file, schema } of schemas) {
    it(`${file} matches ${schema['x-db']?.table}`, async () => {
      const table = schema['x-db']!.table;
      const { rows } = await client.query<Column>(
        `select column_name, is_nullable, column_default, is_generated
         from information_schema.columns where table_schema = 'public' and table_name = $1`,
        [table],
      );
      expect(rows.length, `table ${table} exists`).toBeGreaterThan(0);
      const columns = new Map(rows.map((r) => [r.column_name, r]));
      const props = Object.keys(schema.properties ?? {});

      for (const prop of props) {
        expect(columns.has(prop), `${table}.${prop} exists`).toBe(true);
      }
      for (const prop of schema.required ?? []) {
        const col = columns.get(prop);
        expect(col, `${table}.${prop} exists`).toBeDefined();
        // A required property is never an optional-and-nullable column without a value.
        const type = schema.properties?.[prop]?.type;
        const nullable = Array.isArray(type) && type.includes('null');
        if (col!.is_nullable === 'NO') {
          expect(nullable, `${table}.${prop} is NOT NULL so the schema cannot allow null`).toBe(
            false,
          );
        }
      }
      // Every NOT NULL column without a default must be required by the schema, or the schema would
      // accept a row the database rejects. Platform-specific item shapes fill the other columns.
      if (table !== 'items') {
        for (const col of rows) {
          if (
            col.is_nullable === 'NO' &&
            col.column_default === null &&
            col.is_generated === 'NEVER'
          ) {
            expect(
              schema.required ?? [],
              `${table}.${col.column_name} is NOT NULL with no default`,
            ).toContain(col.column_name);
          }
        }
      }
    });
  }
});
