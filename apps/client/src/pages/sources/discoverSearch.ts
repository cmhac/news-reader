import type { Outlet } from '../../data/catalogueApi';

/** Search text as Discover compares it: trimmed, lower case, without accents (spec 084 research R5). */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Whether an outlet's name or website contains the search text; an empty search matches all. */
export function matchesOutlet(outlet: Pick<Outlet, 'name' | 'domain'>, query: string): boolean {
  const q = fold(query);
  if (!q) return true;
  return fold(outlet.name).includes(q) || fold(outlet.domain).includes(q);
}
