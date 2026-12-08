import type { ErrorObject } from 'ajv';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import type { ContractBundle } from './generated/contracts.js';
import { schemas, type SchemaName } from './generated/schemas.js';

/** `ContractBundle` has one optional property per schema, typed as that schema's type. */
export type ContractTypes = Required<ContractBundle>;
export type ContractName = SchemaName & keyof ContractTypes;

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const ajv = new Ajv2020({ strict: true, allErrors: true });
addFormats(ajv);
// Contract annotations that Ajv should accept and ignore.
ajv.addKeyword('x-version');
ajv.addKeyword('x-db');
for (const schema of Object.values(schemas)) ajv.addSchema(schema);

export const schemaNames = Object.keys(schemas) as SchemaName[];

function compiled(name: SchemaName) {
  const id = (schemas as Record<string, { $id: string } | undefined>)[name]?.$id;
  const validate = id ? ajv.getSchema(id) : undefined;
  if (!validate) throw new Error(`Schema ${name} is not registered`);
  return validate;
}

/** Validates a value against one contract schema, with the same verdicts as the Python models. */
export function validate<N extends ContractName>(
  name: N,
  value: unknown,
): Result<ContractTypes[N]> {
  const check = compiled(name);
  if (check(value)) return { ok: true, value: value as ContractTypes[N] };
  return {
    ok: false,
    errors: (check.errors as ErrorObject[]).map((e) => `${e.instancePath || '/'} ${e.message}`),
  };
}

/** Verdict without the types, for the fixtures runner. */
export function isValid(name: SchemaName, value: unknown): boolean {
  return compiled(name)(value) === true;
}
