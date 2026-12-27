import { describe, expect, it } from 'vitest';
import { byLetter, filterRows, searchRows, type SourceRow } from './sourceList';

const row = (name: string, over: Partial<SourceRow> = {}): SourceRow => ({
  key: name,
  id: name,
  kind: 'news',
  name,
  ...over,
});

const names = (rows: SourceRow[]) => rows.map((r) => r.name);

describe('the Sources list (spec 122)', () => {
  it('lists A to Z under letters, ignoring a leading "The", with other characters first', () => {
    const groups = byLetter(
      ['The City', 'Chartr', 'Éire Weekly', '404 Media', 'The Markup', 'Theory', 'eel', 'Big'].map(
        (n) => row(n),
      ),
    );
    expect(groups.map((g) => [g.letter, names(g.rows)])).toEqual([
      ['#', ['404 Media']],
      ['B', ['Big']],
      ['C', ['Chartr', 'The City']],
      ['E', ['eel', 'Éire Weekly']],
      ['M', ['The Markup']],
      ['T', ['Theory']],
    ]);
  });

  it('filters by kind and by unread newsletters', () => {
    const rows = [
      row('Outlet'),
      row('Quiet', { kind: 'newsletter', unread: 0 }),
      row('Fresh', { kind: 'newsletter', unread: 3 }),
    ];
    expect(names(filterRows(rows, 'all'))).toEqual(['Outlet', 'Quiet', 'Fresh']);
    expect(names(filterRows(rows, 'outlets'))).toEqual(['Outlet']);
    expect(names(filterRows(rows, 'newsletters'))).toEqual(['Quiet', 'Fresh']);
    expect(names(filterRows(rows, 'unread'))).toEqual(['Fresh']);
  });

  it('searches names without minding case or accents, grouped by kind and sorted', () => {
    const rows = [
      row('The Markup'),
      row('Éire', { kind: 'newsletter' }),
      row('Markets', { kind: 'newsletter' }),
    ];
    const found = searchRows(rows, 'mark');
    expect(names(found.newsletters)).toEqual(['Markets']);
    expect(names(found.outlets)).toEqual(['The Markup']);
    expect(names(searchRows(rows, 'eire').newsletters)).toEqual(['Éire']);
  });
});
