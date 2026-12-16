import { imageSize } from '@news-reader/gmail-edge/imageSize';
import { appGmailBudget, realClock, UnitBudget, type Clock } from '../budget';
import { GmailError } from '../firstPass/gmailRest';
import { OUT_OF_BOUNDS_QUERY } from '../outOfBounds';
import { senderKey } from '../firstPass/runFirstPass';
import { bodyHtml, titleOf } from './body';
import { detectWithBody } from './detectBody';
import { candidates, choose, type Picture } from './featured';
import { ATTACHMENT_UNITS, FULL_UNITS, LIST_UNITS, type GmailFull } from './gmailFull';
import { decodeBase64Url, parseMessage, type ParsedMessage } from './parse';
import { choosePreview, PREVIEW_RULES_VERSION } from './preview';
import type { ApprovalServer } from './server';
import { FetchStopped, type ApprovalStore, type FetchState, type StopReason } from './store';

/**
 * Spec 089: right after a reader approves a waiting sender, their app reads that sender's mail
 * from the last 30 days in Gmail and stores it at once, the way the background Gmail job would
 * (same rules, same limits), so it shows in the feed within seconds and unread. Whatever does not
 * fit in a minute, or fails, the background job's backfill picks up within about 10 minutes.
 */

/** Every search leaves out mail the app never reads (spec 091). */
export const BASE_QUERY = OUT_OF_BOUNDS_QUERY;

export interface ApprovalLimits {
  durationMs: number;
  inFlight: number;
  lookbackDays: number;
  /** The worker's GMAIL_MAX_IMAGE_BYTES default, and five of them per email. */
  maxImageBytes: number;
  maxImagesBytesPerMail: number;
}

export const DEFAULT_APPROVAL_LIMITS: ApprovalLimits = {
  durationMs: 60_000,
  inFlight: 4,
  lookbackDays: 30,
  maxImageBytes: 2 * 1024 * 1024,
  maxImagesBytesPerMail: 10 * 1024 * 1024,
};

export interface ApprovalSender {
  id: string;
  address: string;
  displayName: string | null;
}

export interface ApprovalResult {
  state: FetchState | 'not-started';
  reason: StopReason | null;
  checked: number;
  stored: number;
}

export interface ApprovalOptions {
  sender: ApprovalSender;
  server: ApprovalServer;
  store: ApprovalStore;
  gmail: (token: string) => GmailFull;
  clock?: Clock;
  budget?: UnitBudget;
  limits?: ApprovalLimits;
  /** Undo, reject, sign-out: abort with the stop reason as the abort reason. */
  signal?: AbortSignal;
  /** Called each time a newsletter is stored, with the count so far. */
  onStored?: (stored: number) => void;
}

class Stop extends Error {
  constructor(readonly reason: StopReason) {
    super(reason);
  }
}

const TOKEN_REASON = {
  'signed-out': 'signed-out',
  refused: 'token-refused',
  'not-connected': 'token-refused',
  unavailable: 'error',
} as const;

export async function runApprovalFetch(options: ApprovalOptions): Promise<ApprovalResult> {
  const { sender, server, store, clock = realClock, budget = appGmailBudget } = options;
  const limits = options.limits ?? DEFAULT_APPROVAL_LIMITS;
  const result: ApprovalResult = { state: 'not-started', reason: null, checked: 0, stored: 0 };
  const outer = options.signal;
  const external = (): StopReason =>
    typeof outer?.reason === 'string' ? (outer.reason as StopReason) : 'undone';
  if (outer?.aborted) return { ...result, reason: external() };

  let fetchId: string;
  try {
    fetchId = await store.start(sender.id);
  } catch (error) {
    return { ...result, reason: error instanceof FetchStopped ? 'undone' : 'error' };
  }

  const stopper = new AbortController();
  const signal = stopper.signal;
  let stop: Stop | null = null;
  const halt = (reason: StopReason) => {
    stop ??= new Stop(reason);
    stopper.abort();
  };
  const onOuterAbort = () => halt(external());
  outer?.addEventListener('abort', onOuterAbort);
  const deadline = clock.now() + limits.durationMs;
  const timeLeft = () => deadline - clock.now();
  const timer = setTimeout(() => halt('time'), Math.max(0, limits.durationMs));

  const finish = async (state: FetchState, reason: StopReason | null): Promise<ApprovalResult> => {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuterAbort);
    try {
      await store.finish(fetchId, state, result.checked, reason);
    } catch {
      // Already stopped on the server (undo, reject): the record is final there.
    }
    return { ...result, state, reason };
  };

  const answer = await server.token();
  if ('failure' in answer) {
    const reason = TOKEN_REASON[answer.failure];
    return finish(reason === 'signed-out' ? 'stopped' : 'failed', reason);
  }
  const gmail = options.gmail(answer.token);

  /** One Gmail call within the shared budget; waits out a 429 or 503 while time is left. */
  async function withBudget<T>(units: number, run: () => Promise<T>): Promise<T> {
    for (;;) {
      if (signal.aborted) throw stop as Stop; // halt() sets stop before it aborts
      if (timeLeft() <= 0) throw new Stop('time');
      const wait = budget.tryTake(units, clock.now());
      if (wait !== 0) {
        if (wait >= timeLeft()) throw new Stop('time');
        await clock.sleep(wait, signal);
        continue;
      }
      try {
        return await run();
      } catch (error) {
        if (signal.aborted) throw stop as Stop; // halt() sets stop before it aborts
        if (error instanceof GmailError && error.kind === 'wait') {
          if (error.waitMs >= timeLeft()) throw new Stop('time');
          await clock.sleep(error.waitMs, signal);
          continue;
        }
        if (error instanceof GmailError && error.kind === 'refused')
          throw new Stop('gmail-refused');
        throw error;
      }
    }
  }

  const query = `from:${sender.address} newer_than:${limits.lookbackDays}d ${BASE_QUERY}`;
  const queue: string[] = [];
  let pageToken: string | null = null;
  let listed = false;
  let listing: Promise<void> | null = null;
  async function nextId(): Promise<string | null> {
    while (queue.length === 0) {
      if (listed) return null;
      listing ??= withBudget(LIST_UNITS, () => gmail.listIds(query, pageToken, signal)).then(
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

  const ownKey = senderKey(sender.address, sender.displayName);

  async function pictures(message: ParsedMessage, itemId: string) {
    const stored: { id: string; contentId: string | null; size: [number, number] | null }[] = [];
    let total = 0;
    let number = 0;
    for (const attachment of message.attachments) {
      if (
        attachment.size > limits.maxImageBytes ||
        total + attachment.size > limits.maxImagesBytesPerMail
      )
        continue;
      let data = attachment.data;
      if (data === null) {
        try {
          const encoded = await withBudget(ATTACHMENT_UNITS, () =>
            gmail.getAttachment(message.id, attachment.attachmentId as string, signal),
          );
          data = decodeBase64Url(encoded);
        } catch (error) {
          if (error instanceof Stop && error.reason !== 'gmail-refused') throw error;
          continue; // one picture Gmail would not give is left out, as the worker does
        }
      }
      if (data.length > limits.maxImageBytes) continue;
      total += data.length;
      number += 1;
      const size = imageSize(data);
      try {
        const id = await store.storeImage(fetchId, itemId, {
          number,
          data,
          contentType: attachment.contentType,
          contentId: attachment.contentId,
          size,
        });
        stored.push({ id, contentId: attachment.contentId, size });
      } catch (error) {
        if (error instanceof FetchStopped) throw error;
      }
    }
    return stored;
  }

  async function feature(
    html: string,
    itemId: string,
    stored: Awaited<ReturnType<typeof pictures>>,
  ) {
    const found = candidates(html);
    const sizes = await server.measure(found.flatMap((c) => (c.url === null ? [] : [c.url])));
    const chosen: Picture[] = [];
    for (const c of found) {
      if (c.url !== null) {
        const size = sizes[c.url];
        if (size) chosen.push({ url: c.url, imageId: null, width: size[0], height: size[1] });
        continue;
      }
      const image = stored.find((s) => s.contentId === c.contentId);
      if (image?.size)
        chosen.push({ url: null, imageId: image.id, width: image.size[0], height: image.size[1] });
    }
    try {
      await store.saveFeatured(fetchId, itemId, choose(chosen));
    } catch (error) {
      if (error instanceof FetchStopped) throw error;
      // Left unchecked: the background job's 30-day catch-up chooses it later.
    }
  }

  async function handle(id: string): Promise<void> {
    let raw;
    try {
      raw = await withBudget(FULL_UNITS, () => gmail.getFull(id, signal));
    } catch (error) {
      if (error instanceof Stop) throw error;
      return; // one email Gmail could not return is skipped; the background job reads it later
    }
    result.checked += 1;
    if (signal.aborted) throw stop as Stop; // halt() sets stop before it aborts
    const message = parseMessage(raw);
    if (!message || !detectWithBody(message).isCandidate) return;
    // Spec 050: another name on the same address is another newsletter.
    if (senderKey(message.fromAddress, message.fromName) !== ownKey) return;
    const html = bodyHtml(message);
    const itemId = await store.storeLetter(fetchId, {
      externalId: message.id,
      title: titleOf(message.subject),
      description: choosePreview(message.html, message.text, message.subject, message.snippet),
      publishedAt: message.receivedAt.toISOString(),
      senderAddress: message.fromAddress,
      html,
      previewVersion: PREVIEW_RULES_VERSION,
    });
    if (itemId === null) return;
    result.stored += 1;
    options.onStored?.(result.stored);
    await feature(html, itemId, await pictures(message, itemId));
  }

  async function reader(): Promise<void> {
    for (;;) {
      const id = await nextId();
      if (id === null) return;
      await handle(id);
    }
  }

  await Promise.all(
    Array.from({ length: limits.inFlight }, () =>
      reader().catch((error: unknown) => {
        if (error instanceof Stop) halt(error.reason);
        else if (error instanceof FetchStopped) halt(external());
        else halt('error');
      }),
    ),
  );
  const ended = stop as Stop | null;
  if (ended === null) return finish('done', null);
  const failed = ended.reason === 'error' || ended.reason === 'gmail-refused';
  return finish(failed ? 'failed' : 'stopped', ended.reason);
}
