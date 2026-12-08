// Generates src/generated/contracts.ts (types) and src/generated/schemas.ts (the schemas as data)
// from every schema in schemas/. Run through `pnpm gate contracts --write`; never by hand.
// One bundle schema references each file, so every shape is declared exactly once.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { compile } from 'json-schema-to-typescript';

const root = resolve(import.meta.dirname, '..');
const schemasDir = join(root, 'schemas');
const outDir = resolve(process.argv[2] ?? join(root, 'src/generated'));
const files = readdirSync(schemasDir)
  .filter((f) => f.endsWith('.schema.json'))
  .sort();

const bundle = {
  $id: 'https://news-reader.invalid/schemas/_bundle.schema.json',
  title: 'ContractBundle',
  type: 'object',
  additionalProperties: false,
  properties: Object.fromEntries(files.map((f) => [f.replace('.schema.json', ''), { $ref: f }])),
};

const banner =
  '/* eslint-disable */\n/**\n * Generated from packages/contracts/schemas. DO NOT EDIT BY HAND.\n * Run `pnpm gate contracts --write` to regenerate.\n */';

const types = await compile(bundle, 'ContractBundle', {
  cwd: schemasDir,
  bannerComment: banner,
  additionalProperties: false,
  format: false,
  strictIndexSignatures: true,
});

const schemas = Object.fromEntries(
  files.map((f) => [
    f.replace('.schema.json', ''),
    JSON.parse(readFileSync(join(schemasDir, f), 'utf8')),
  ]),
);
const data = `${banner}\nexport const schemas = ${JSON.stringify(schemas, null, 2)} as const;\n\nexport type SchemaName = keyof typeof schemas;\n`;

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'contracts.ts'), types.replace(/\s+$/, '') + '\n');
writeFileSync(join(outDir, 'schemas.ts'), data);
