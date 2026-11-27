export interface VersionedChange<T> {
  value: T;
  next: number;
}

export interface VersionedChangesOptions {
  after: number;
  signal?: AbortSignal | undefined;
}

export interface VersionedStreamOptions<T> {
  same: (shown: T, value: T) => boolean;
}

interface Shown<T> {
  value: T;
  version: number;
}

export function leftOf(signal: AbortSignal | undefined): Promise<void> {
  return new Promise<void>((resolve) => {
    if (signal?.aborted === true) {
      resolve();
    }
    signal?.addEventListener(
      "abort",
      () => {
        resolve();
      },
      { once: true },
    );
  });
}

export class VersionedStream<T> {
  private static versions = 0;
  private shown: Shown<T> | null = null;
  private wake = Promise.withResolvers<void>();

  public constructor(private readonly options: VersionedStreamOptions<T>) {}

  public get latest(): VersionedChange<T> | null {
    return this.shown === null
      ? null
      : { value: this.shown.value, next: this.shown.version };
  }

  public publish(value: T): boolean {
    if (this.shown !== null && this.options.same(this.shown.value, value)) {
      return false;
    }
    VersionedStream.versions += 1;
    this.shown = { value, version: VersionedStream.versions };
    const woken = this.wake;
    this.wake = Promise.withResolvers<void>();
    woken.resolve();
    return true;
  }

  public forget(): void {
    this.shown = null;
  }

  public async *changes({
    after,
    signal,
  }: VersionedChangesOptions): AsyncGenerator<VersionedChange<T>> {
    const left = leftOf(signal);
    let cursor = after;
    for (;;) {
      const woken = this.wake.promise;
      const shown = this.shown;
      if (shown !== null && shown.version !== cursor) {
        cursor = shown.version;
        yield { value: shown.value, next: cursor };
      }
      await Promise.race([woken, left]);
      if (signal?.aborted === true) {
        return;
      }
    }
  }
}
