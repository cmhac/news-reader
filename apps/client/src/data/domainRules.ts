import general from '@news-reader/contracts/data/general-sites.json' with { type: 'json' };
import { looksShort, siteOf } from './bluesky';

/** One of an outlet's domain rules: a site with its subdomains and an optional section
 * (`/athletic`), which belongs to the outlet or is left out of it (spec 124). */
export interface DomainRule {
  source: string;
  host: string;
  section: string;
  belongs: boolean;
}

/** An address an account's posts link to, with how many of its links go there. `clear` when the
 * news job would add it by itself. */
export interface LinkedDomain {
  host: string;
  section: string;
  count: number;
  clear: boolean;
}

const GENERAL = new Set(Object.values(general as Record<string, string[]>).flat());

const parse = (url: string): { host: string; path: string } | null => {
  if (!/^https?:\/\//i.test(url.trim())) return null;
  try {
    const { hostname, pathname } = new URL(url.trim());
    return {
      host: hostname.toLowerCase().replace(/^www\./, ''),
      path: pathname.toLowerCase().replace(/\/+$/, ''),
    };
  } catch {
    return null;
  }
};

/** "sports.example.org", then "example.org": a rule for a site covers its subdomains. */
const levels = (host: string) => {
  const labels = host.split('.');
  return labels.slice(0, -1).map((_, start) => labels.slice(start).join('.'));
};

/** Whole path parts only: `/athletic` does not cover `/athletics`. */
const covers = (rule: DomainRule, path: string) =>
  rule.section === '' || path === rule.section || path.startsWith(`${rule.section}/`);

/** Every rule that covers an address, the most specific first: the longer site, then the longer
 * section, then an owner before a rule that leaves the address out. The same order as the news
 * job's rules.py. */
export function matching(url: string, rules: DomainRule[]): DomainRule[] {
  const at = parse(url);
  if (!at) return [];
  return levels(at.host).flatMap((host) =>
    rules
      .filter((r) => r.host === host && covers(r, at.path))
      .sort((a, b) => b.section.length - a.section.length || Number(b.belongs) - Number(a.belongs)),
  );
}

/** The outlet an address belongs to, or null. */
export function ownerOf(url: string, rules: DomainRule[]): string | null {
  const out = new Set<string>();
  for (const rule of matching(url, rules)) {
    if (!rule.belongs) out.add(rule.source);
    else if (!out.has(rule.source)) return rule.source;
  }
  return null;
}

/** Below this many links, or this share of them, a domain says too little (FR-008). */
const ENOUGH_POSTS = 3;
const ENOUGH_SHARE = 0.05;
/** From here on it is clearly the outlet's own (FR-010), unless it is another outlet's site. */
const CLEAR_POSTS = 5;
const CLEAR_SHARE = 0.2;

/** The first part of a path, unless it is a date or a number. */
const sectionOf = (path: string) => {
  const first = /^\/([^/]{1,100})\/[^/]/.exec(path)?.[1];
  return first && !/^\d+$/.test(first) ? `/${first}` : '';
};

/**
 * The other addresses an account's posts often link to, for Add outlet (FR-011): the same rules as
 * the suggestions the database makes. `domain` is the new outlet's own, and `others` are the
 * domains of outlets already listed. Of a listed outlet's site, only a section that most links go
 * to is offered, such as nytimes.com/athletic.
 */
export function linkedDomains(
  links: string[],
  domain: string,
  services: string[],
  others: string[],
): LinkedDomain[] {
  const own = domain
    .trim()
    .toLowerCase()
    .replace(/^www\./, '');
  const sites = new Map<string, { shared: boolean; sections: Map<string, number> }>();
  for (const link of links) {
    const at = parse(link);
    if (!at || looksShort(link)) continue;
    const site = siteOf(link);
    const parents = levels(at.host);
    if (parents.includes(own) || services.includes(site)) continue;
    if (parents.some((host) => GENERAL.has(host))) continue;
    const shared = parents.some((host) => others.includes(host));
    const found = sites.get(at.host) ?? { shared, sections: new Map<string, number>() };
    const section = sectionOf(at.path);
    found.sections.set(section, (found.sections.get(section) ?? 0) + 1);
    sites.set(at.host, found);
  }
  const offered = [...sites].flatMap(([host, { shared, sections }]): LinkedDomain[] => {
    if (shared) {
      return [...sections]
        .filter(([section, count]) => section !== '' && count * 2 > links.length)
        .map(([section, count]) => ({ host, section, count, clear: false }));
    }
    const count = [...sections.values()].reduce((sum, n) => sum + n, 0);
    const clear = count >= CLEAR_POSTS && count >= links.length * CLEAR_SHARE;
    return [{ host, section: sections.size === 1 ? [...sections.keys()][0]! : '', count, clear }];
  });
  return offered
    .filter((d) => d.count >= ENOUGH_POSTS && d.count >= links.length * ENOUGH_SHARE)
    .sort((a, b) => b.count - a.count || a.host.localeCompare(b.host));
}
