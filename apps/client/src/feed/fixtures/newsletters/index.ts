/** Synthetic newsletters for the spec 041 tests: shaped like common builders, sample text only. */
import beehiiv from './beehiiv.html?raw';
import mailchimp from './mailchimp.html?raw';
import substack from './substack.html?raw';
import tablesNews from './tables-news.html?raw';

export const FIXTURES: Record<string, string> = {
  substack,
  mailchimp,
  beehiiv,
  'tables-news': tablesNews,
};
