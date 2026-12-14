import { detect, readMetadata, type DetectedAs, type HeaderMessage } from './detect';
import { GET_UNITS, GmailError, LIST_UNITS, type GmailReader } from './gmailRest';

/**
 * The app's first Gmail pass (spec 062 research R4): right after a reader connects Gmail, read the
 * headers of their newest emails for up to a minute and save each newsletter sender as soon as it
 * is found, so the review list fills while they watch. The background job checks the rest of the
 * last 30 days later. Only headers and Gmail's one-line snippet are read; nothing is stored for an
 * email that is not a candidate.
 */

export const FIRST_PASS_QUERY = '-in:spam -in:trash -in:sent -from:me newer_than:30d';

export interface FirstPassLimits {
  /** Stop starting reads after this long. */
  durationMs: number;
  /** Gmail allows 6,000 units a minute a user; keep this much under it. */
  budgetUnits: number;
  windowMs: number;
  inFlight: number;
}

export const DEFAULT_LIMITS: FirstPassLimits = {
  durationMs: 60_000,
  budgetUnits: 5_500,
  windowMs: 60_000,
  inFlight: 8,
};

/** The most previews a found sender is given, newest first (spec 052). */
export const PREVIEWS_PER_SENDER = 5;

export type FirstPassStatus = 'running' | 'done' | 'failed' | 'skipped';

export interface FirstPassProgress {
  status: FirstPassStatus;
  checked: number;
  senders: number;
  /** Received time of the oldest email checked, ISO; null before the first. */
  backTo: string | null;
}

export interface PreviewInput {
  message_id: string;
  subject: string;
  snippet: string;
  received_at: string;
}

export interface FoundSender {
  address: string;
  displayName: string | null;
  detectedAs: DetectedAs;
  previews: PreviewInput[];
}

/** Where the pass records what it finds: the database functions of spec 062 (or the demo). */
export interface FirstPassStore {
  /** True once per Gmail connection: false when a pass already ran, here or on another device. */
  claim(): Promise<boolean>;
  saveSender(sender: FoundSender): Promise<void>;
  finish(record: { checked: number; senders: number; backTo: string | null }): Promise<void>;
}

export interface Clock {
  now(): number;
  sleep(ms: number, signal: AbortSignal): Promise<void>;
}

export const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms, signal) =>
    new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        resolve();
      });
    }),
};

export interface FirstPassOptions {
  gmail: GmailReader;
  store: FirstPassStore;
  clock?: Clock;
  limits?: FirstPassLimits;
  onProgress?: (progress: FirstPassProgress) => void;
  /** Stops the pass early (sign-out, disconnect); what was found is kept. */
  signal?: AbortSignal;
}

/** The sender key of spec 050: one address can carry several newsletters by name. */
export const senderKey = (address: string, name: string | null): string =>
  `${address.toLowerCase()}\n${(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase()}`;

const previewOf = (message: HeaderMessage): PreviewInput => ({
  message_id: message.id,
  subject: message.subject.slice(0, 300),
  snippet: message.snippet,
  received_at: message.receivedAt.toISOString(),
});

class Stop extends Error {}

export async function runFirstPass(options: FirstPassOptions): Promise<FirstPassProgress> {
  const { gmail, store, clock = realClock, limits = DEFAULT_LIMITS, onProgress } = options;
  const progress: FirstPassProgress = { status: 'running', checked: 0, senders: 0, backTo: null };
  const emit = () => onProgress?.({ ...progress });

  let claimed: boolean;
  try {
    claimed = await store.claim();
  } catch {
    progress.status = 'failed';
    emit();
    return { ...progress };
  }
  if (!claimed) {
    progress.status = 'skipped';
    emit();
    return { ...progress };
  }
  emit();

  const stopper = new AbortController();
  const signal = stopper.signal;
  const outer = options.signal;
  if (outer?.aborted) stopper.abort();
  outer?.addEventListener('abort', () => stopper.abort());
  const deadline = clock.now() + limits.durationMs;
  const timeLeft = () => deadline - clock.now();
  let failed = false;

  const spent: { at: number; units: number }[] = [];
  /** Waits until `units` fit in the rolling window; Stop when that would pass the deadline. */
  async function spend(units: number): Promise<void> {
    for (;;) {
      if (signal.aborted || timeLeft() <= 0) throw new Stop();
      const now = clock.now();
      while (spent.length > 0 && (spent[0] as { at: number }).at <= now - limits.windowMs) {
        spent.shift();
      }
      const used = spent.reduce((sum, entry) => sum + entry.units, 0);
      if (used + units <= limits.budgetUnits) {
        spent.push({ at: now, units });
        return;
      }
      const wait = (spent[0] as { at: number }).at + limits.windowMs - now;
      if (wait >= timeLeft()) throw new Stop();
      await clock.sleep(wait, signal);
    }
  }

  /** One Gmail call within the budget; waits out a 429 or 503 while time is left. */
  async function withBudget<T>(units: number, run: () => Promise<T>): Promise<T> {
    for (;;) {
      await spend(units);
      try {
        return await run();
      } catch (error) {
        if (signal.aborted) throw new Stop();
        if (error instanceof GmailError && error.kind === 'wait') {
          if (error.waitMs >= timeLeft()) throw new Stop();
          await clock.sleep(error.waitMs, signal);
          continue;
        }
        if (error instanceof GmailError && error.kind === 'refused') {
          failed = true;
          throw new Stop();
        }
        throw error;
      }
    }
  }

  // Ids, newest first, one page at a time as the readers need them.
  const queue: string[] = [];
  let pageToken: string | null = null;
  let listed = false;
  let listing: Promise<void> | null = null;
  async function nextId(): Promise<string | null> {
    while (queue.length === 0) {
      if (listed) return null;
      listing ??= withBudget(LIST_UNITS, () =>
        gmail.listIds(FIRST_PASS_QUERY, pageToken, signal),
      ).then(
        (page) => {
          queue.push(...page.ids);
          pageToken = page.next;
          listed = page.next === null;
          listing = null;
        },
        (error: unknown) => {
          listing = null;
          throw error;
        },
      );
      await listing;
    }
    return queue.shift() as string;
  }

  const found = new Map<string, { times: number[]; saving: Promise<void> }>();
  function save(message: HeaderMessage, detectedAs: DetectedAs) {
    const key = senderKey(message.fromAddress, message.fromName);
    const time = message.receivedAt.getTime();
    const known = found.get(key);
    if (known) {
      // Only an email among the sender's newest five is worth a preview.
      const newest = [...known.times].sort((a, b) => b - a);
      if (
        newest.length >= PREVIEWS_PER_SENDER &&
        time <= (newest[PREVIEWS_PER_SENDER - 1] as number)
      ) {
        return;
      }
      known.times.push(time);
    } else {
      progress.senders += 1;
    }
    const entry = known ?? { times: [time], saving: Promise.resolve() };
    found.set(key, entry);
    const sender: FoundSender = {
      address: message.fromAddress,
      displayName: message.fromName,
      detectedAs,
      previews: [previewOf(message)],
    };
    entry.saving = entry.saving.then(() => store.saveSender(sender)).catch(() => undefined);
  }

  async function reader(): Promise<void> {
    for (;;) {
      const id = await nextId();
      if (id === null) return;
      let raw;
      try {
        raw = await withBudget(GET_UNITS, () => gmail.getMetadata(id, signal));
      } catch (error) {
        // One email Gmail could not return is skipped; the background job reads it later.
        if (error instanceof Stop) throw error;
        continue;
      }
      const message = readMetadata(raw);
      progress.checked += 1;
      if (message) {
        const at = message.receivedAt.toISOString();
        if (progress.backTo === null || at < progress.backTo) progress.backTo = at;
        const detection = detect(message);
        if (detection.isCandidate) save(message, detection.detectedAs);
      }
      emit();
    }
  }

  const timer = setTimeout(() => stopper.abort(), Math.max(0, timeLeft()));
  const readers = Array.from({ length: limits.inFlight }, () =>
    reader().catch((error: unknown) => {
      if (!(error instanceof Stop)) failed = true;
      stopper.abort();
    }),
  );
  await Promise.all(readers);
  clearTimeout(timer);
  await Promise.all([...found.values()].map((entry) => entry.saving));

  progress.status = failed ? 'failed' : 'done';
  try {
    await store.finish({
      checked: progress.checked,
      senders: progress.senders,
      backTo: progress.backTo,
    });
  } catch {
    // The record is only for the setup screen's progress line; the senders are saved.
  }
  emit();
  return { ...progress };
}
