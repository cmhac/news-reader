import type { AdminAccount } from '../../data/adminApi';
import { looksShort, onDomain, siteOf } from '../../data/bluesky';

/** Fewer story links than this say too little about an account (spec 123 FR-015, FR-018). */
export const ENOUGH_LINKS = 5;

const most = (part: number, all: number) => all >= ENOUGH_LINKS && part * 2 > all;

/** An account whose story links are mostly skipped, with the site most of those went to. */
export type SkippedAccount = AdminAccount & { skippedSite: string };

/** True when more than half of the account's story links were skipped in the past 7 days. */
export const mostlySkipped = (account: AdminAccount): account is SkippedAccount =>
  account.active && account.skippedSite !== null && most(account.linksSkipped, account.linkPosts);

/** Services where each outlet has its own subdomain. The same list as the news job's links.py. */
const SHARED = ['visitlink.me'];

/** What an account's recent links say before it is added. */
export type LinkNote =
  { kind: 'service'; host: string; count: number; all: number } | { kind: 'other' };

/**
 * Whether most of an account's links lead away from the outlet's domain (spec 123 FR-018), from
 * addresses alone: nothing is requested. A known short-link service could lead anywhere, so its
 * links count toward the total and nothing else. `isOwn` is for the outlet's other domains.
 */
export function noteFor(
  links: string[],
  domain: string,
  services: string[],
  outletDomains: string[],
  isOwn: (link: string) => boolean = () => false,
): LinkNote | null {
  if (!domain.trim()) return null;
  const unknown = new Map<string, number>();
  let other = 0;
  for (const link of links) {
    const site = siteOf(link);
    if (onDomain(site, domain) || isOwn(link)) continue;
    if (services.includes(SHARED.find((s) => onDomain(site, s)) ?? site)) continue;
    if (looksShort(link) && !outletDomains.some((d) => onDomain(site, d))) {
      unknown.set(site, (unknown.get(site) ?? 0) + 1);
    } else {
      other += 1;
    }
  }
  for (const [host, count] of unknown) {
    if (most(count, links.length)) return { kind: 'service', host, count, all: links.length };
  }
  return most(other, links.length) ? { kind: 'other' } : null;
}
