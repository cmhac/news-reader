/**
 * A spec folder's root README.md (specs/NNN-slug/README.md). A feature may update the README of an
 * earlier spec it replaces, so gates that work out which spec folder a change belongs to ignore
 * these paths (spec 067). One definition keeps spec-check and qa-report from drifting apart.
 */
export const isSpecRootReadme = (path: string): boolean =>
  /^specs\/\d{3,}-[^/]+\/README\.md$/.test(path);

export const withoutSpecReadmes = (paths: string[]): string[] =>
  paths.filter((p) => !isSpecRootReadme(p));
