/**
 * The E-reader switch record (spec 087 data-model.md, `nr.ereader`), on this device only.
 * Absent: never switched. `on`: the app switched this device to E-reader by itself, which wins
 * over the account's mode here. `done`: never switch again (undone, chosen in Settings, or E-reader
 * was already on).
 */
export const EREADER_KEY = 'nr.ereader';

export type EreaderRecord = 'on' | 'done' | null;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function readRecord(store: Store | null): EreaderRecord {
  try {
    const value = store?.getItem(EREADER_KEY);
    return value === 'on' || value === 'done' ? value : null;
  } catch {
    return null;
  }
}

export function writeRecord(store: Store | null, value: 'on' | 'done'): void {
  try {
    store?.setItem(EREADER_KEY, value);
  } catch {
    // Private browsing may refuse storage; the switch still applies for this visit.
  }
}
