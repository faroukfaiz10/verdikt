export interface RetryOnceOptions {
  unsaidMs: number;
  ceilingMs: number;
}

export class RetryOnce {
  private timer: NodeJS.Timeout | null = null;
  private spent = false;

  public constructor(
    private readonly retry: () => void,
    private readonly options: RetryOnceOptions,
  ) {}

  public triggered(): void {
    this.spent = false;
  }

  public refused(retryAfterMs: number | null): void {
    if (this.timer !== null || this.spent) {
      return;
    }
    const delay = Math.min(
      retryAfterMs ?? this.options.unsaidMs,
      this.options.ceilingMs,
    );
    this.timer = setTimeout(() => {
      this.timer = null;
      this.retry();
      this.spent = true;
    }, delay);
    this.timer.unref();
  }

  public stop(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
