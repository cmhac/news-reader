import { WIDE_QUERY } from '@news-reader/ui';
import { useEffect, useState } from 'react';

/** True at desktop width (48rem and up): sidebar instead of bottom tabs, newsletter beside the list. */
export function useWide(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(WIDE_QUERY);
    const update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide;
}
