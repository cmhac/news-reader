/**
 * Gmail allows 6,000 quota units a minute for each user. Everything the app reads from Gmail with
 * the reader's token (the first pass of spec 062 and the quick fetches of spec 089) can share one
 * rolling one-minute budget, kept a little under that limit, so several runs at once never trip it.
 */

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

export const BUDGET_UNITS = 5_500;
export const WINDOW_MS = 60_000;

export class UnitBudget {
  private readonly spent: { at: number; units: number }[] = [];

  constructor(
    readonly budgetUnits = BUDGET_UNITS,
    readonly windowMs = WINDOW_MS,
  ) {}

  /**
   * Records `units` when they fit in the rolling window now and returns 0; otherwise returns how
   * long to wait before they might fit (Infinity when waiting cannot help).
   */
  tryTake(units: number, now: number): number {
    while (this.spent.length > 0 && (this.spent[0] as { at: number }).at <= now - this.windowMs) {
      this.spent.shift();
    }
    const used = this.spent.reduce((sum, entry) => sum + entry.units, 0);
    if (used + units <= this.budgetUnits) {
      this.spent.push({ at: now, units });
      return 0;
    }
    const oldest = this.spent[0];
    return oldest === undefined ? Infinity : oldest.at + this.windowMs - now;
  }
}

/** The one budget this app's Gmail reads share. */
export const appGmailBudget = new UnitBudget();
