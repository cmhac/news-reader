import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { isReaderPaging, useReaderPaging } from './useReaderPaging';

describe('isReaderPaging', () => {
  it('is on only when the effective mode is E-reader (stored as eink)', () => {
    expect(isReaderPaging('', 'eink')).toBe(true);
    expect(isReaderPaging('', 'light')).toBe(false);
    expect(isReaderPaging('', 'dark')).toBe(false);
    expect(isReaderPaging('', 'system')).toBe(false);
    expect(isReaderPaging('', null)).toBe(false);
  });

  it('lets ?mode= in the address win, as the gates and recordings use it', () => {
    expect(isReaderPaging('?mode=eink', 'light')).toBe(true);
    expect(isReaderPaging('?mode=light', 'eink')).toBe(false);
  });
});

describe('useReaderPaging', () => {
  const at =
    (path: string) =>
    ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
    );

  it('reads the address of the current route', () => {
    expect(
      renderHook(() => useReaderPaging('light'), { wrapper: at('/feed?mode=eink') }).result.current,
    ).toBe(true);
    expect(
      renderHook(() => useReaderPaging('light'), { wrapper: at('/feed') }).result.current,
    ).toBe(false);
  });
});
