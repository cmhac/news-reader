import { describe, expect, it } from 'vitest';
import { fold, matchesOutlet } from './discoverSearch';

const tampa = { name: 'Tampa Bay Times', domain: 'tampabay.com' };

describe('Discover search (spec 084)', () => {
  it('folds case, accents and spaces at the ends', () => {
    expect(fold('  Café Señor ')).toBe('cafe senor');
  });

  it('matches the name or the website, ignoring case and accents', () => {
    expect(matchesOutlet(tampa, 'TAMP')).toBe(true);
    expect(matchesOutlet(tampa, 'bay.com')).toBe(true);
    expect(matchesOutlet({ name: 'El Nuevo Herald', domain: 'elnuevoherald.com' }, 'nuévo')).toBe(
      true,
    );
    expect(matchesOutlet(tampa, 'miami')).toBe(false);
  });

  it('matches everything when the search is empty', () => {
    expect(matchesOutlet(tampa, '   ')).toBe(true);
  });
});
