/**
 * The files that make up the shared data contract (constitution V): schemas and generated types,
 * migrations, database tests, seed and the worker-core interfaces. Any feature may change them in
 * its own pull request (spec 021); CI summary lists the ones a pull request changes.
 */
export const CONTRACT_PATHS: readonly RegExp[] = [
  /^packages\/contracts\//,
  /^packages\/contracts-py\//,
  /^supabase\/migrations\//,
  /^supabase\/tests\//,
  /^supabase\/seed\//,
  /^packages\/worker-core\/src\/news_reader_worker_core\/interfaces\.py$/,
];

/** The contract files among `files`, in input order, without duplicates. */
export function contractFiles(files: string[]): string[] {
  return [...new Set(files.filter((f) => CONTRACT_PATHS.some((p) => p.test(f))))];
}
