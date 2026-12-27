/** One source in the Sources list (spec 122): a followed outlet or an approved newsletter. */
export interface SourceRow {
  key: string;
  id: string;
  kind: 'news' | 'newsletter';
  name: string;
  logo?: string | null;
  /** Newsletters only; missing when the counts have not loaded. */
  unread?: number;
  /** A line under the name, such as "No new stories". */
  note?: string;
}

export type SourceFilter = 'all' | 'newsletters' | 'outlets' | 'unread';

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** The name as ordered and lettered: without a leading "The". */
const sortName = (name: string) => name.replace(/^the\s+/i, '');

const letterOf = (name: string) => {
  const first = fold(sortName(name)).charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
};

const byName = (a: SourceRow, b: SourceRow) =>
  Number(letterOf(a.name) !== '#') - Number(letterOf(b.name) !== '#') ||
  sortName(a.name).localeCompare(sortName(b.name), 'en', { sensitivity: 'base' });

/** The rows A to Z in groups of one letter each, "#" first. */
export function byLetter(rows: SourceRow[]): { letter: string; rows: SourceRow[] }[] {
  const groups: { letter: string; rows: SourceRow[] }[] = [];
  for (const row of [...rows].sort(byName)) {
    const letter = letterOf(row.name);
    const last = groups.at(-1);
    if (last?.letter === letter) last.rows.push(row);
    else groups.push({ letter, rows: [row] });
  }
  return groups;
}

export function filterRows(rows: SourceRow[], filter: SourceFilter): SourceRow[] {
  if (filter === 'all') return rows;
  if (filter === 'unread') return rows.filter((r) => (r.unread ?? 0) > 0);
  const kind = filter === 'newsletters' ? 'newsletter' : 'news';
  return rows.filter((r) => r.kind === kind);
}

/** The rows whose name contains the search, newsletters and outlets apart, each A to Z. */
export function searchRows(rows: SourceRow[], text: string) {
  const wanted = fold(text.trim());
  const found = rows.filter((r) => fold(r.name).includes(wanted)).sort(byName);
  return {
    newsletters: found.filter((r) => r.kind === 'newsletter'),
    outlets: found.filter((r) => r.kind === 'news'),
  };
}
