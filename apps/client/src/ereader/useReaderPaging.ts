import { useLocation } from 'react-router-dom';
import type { Theme } from '../data/settingsApi';
import { effectiveMode } from '../settings/displayMode';

/** E-reader (stored as `eink`, spec 087) turns pages instead of scrolling. */
export const isReaderPaging = (search: string, theme: Theme | null): boolean =>
  effectiveMode(search, theme) === 'eink';

/** Whether the screens that turn pages (feed, newsletter) should turn them now. */
export function useReaderPaging(theme: Theme | null): boolean {
  return isReaderPaging(useLocation().search, theme);
}
