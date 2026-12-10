/** Outlet requests (spec 024 story 7): readers ask for a missing outlet; they never set one up. */

export type RequestStatus = 'waiting' | 'added' | 'not_added';

/** One of the signed-in reader's own requests. */
export interface MyRequest {
  id: string;
  name: string;
  website: string;
  domain: string;
  note: string | null;
  status: RequestStatus;
  createdAt: string;
  answeredAt: string | null;
}

/** One waiting request as the administrator sees it, with who asked. */
export interface WaitingRequest {
  id: string;
  domain: string;
  name: string;
  website: string;
  note: string | null;
  email: string;
  createdAt: string;
}

/** Every waiting request for one website, newest asker first. */
export interface RequestGroup {
  domain: string;
  names: string[];
  notes: string[];
  askers: { email: string; at: string }[];
}

export const STATUS_LABEL: Record<RequestStatus, string> = {
  waiting: 'Waiting',
  added: 'Added',
  not_added: 'Not added',
};

export const LIMITS = { name: 120, website: 300, note: 500, waiting: 10 } as const;

/** The bare web domain of what a reader typed; the same rule as the database's bare_domain. */
export function bareDomain(website: string): string {
  const noScheme = website
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  const host = noScheme.split('/')[0]!.split('?')[0]!.split('#')[0]!.split(':')[0]!;
  return host.replace(/^www\./, '').replace(/\.+$/, '');
}

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export const NOT_A_SITE = 'Type the outlet’s website, such as houstonchronicle.com.';

/** What is wrong with the form before anything is sent, or null when it can be sent. */
export function checkRequest(name: string, website: string, note: string): string | null {
  if (name.trim() === '') return 'Type the outlet’s name.';
  if (name.trim().length > LIMITS.name) return `Keep the name under ${LIMITS.name} characters.`;
  if (website.trim().length > LIMITS.website || !DOMAIN.test(bareDomain(website))) {
    return NOT_A_SITE;
  }
  if (note.trim().length > LIMITS.note) return `Keep the note under ${LIMITS.note} characters.`;
  return null;
}

/** Groups waiting requests by website, keeping the order of the newest request per site. */
export function groupRequests(rows: WaitingRequest[]): RequestGroup[] {
  const groups = new Map<string, RequestGroup>();
  const sorted = [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const row of sorted) {
    const group = groups.get(row.domain) ?? {
      domain: row.domain,
      names: [],
      notes: [],
      askers: [],
    };
    if (!group.names.includes(row.name)) group.names.push(row.name);
    if (row.note && !group.notes.includes(row.note)) group.notes.push(row.note);
    group.askers.push({ email: row.email, at: row.createdAt });
    groups.set(row.domain, group);
  }
  return [...groups.values()];
}
