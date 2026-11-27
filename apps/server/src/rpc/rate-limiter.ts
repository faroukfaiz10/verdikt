export interface RateLimit {
  calls: number;
  windowMs: number;
}

interface Window {
  startedAt: number;
  calls: number;
}

const SWEEP_ABOVE = 1000;

export class RateLimiter {
  readonly #windows = new Map<string, Window>();

  public constructor(
    private readonly limit: RateLimit,
    private readonly now: () => number,
  ) {}

  public take(key: string): number | null {
    const now = this.now();
    this.sweep(now);
    const current = this.#windows.get(key) ?? null;
    if (current === null || now - current.startedAt >= this.limit.windowMs) {
      this.#windows.set(key, { startedAt: now, calls: 1 });
      return null;
    }
    if (current.calls >= this.limit.calls) {
      return Math.max(
        1,
        Math.ceil((current.startedAt + this.limit.windowMs - now) / 1000),
      );
    }
    current.calls += 1;
    return null;
  }

  private sweep(now: number): void {
    if (this.#windows.size < SWEEP_ABOVE) {
      return;
    }
    for (const [key, window] of this.#windows) {
      if (now - window.startedAt >= this.limit.windowMs) {
        this.#windows.delete(key);
      }
    }
  }
}
