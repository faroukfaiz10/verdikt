import type {
  ChangeFeedLifecycle,
  ChangeFeedPort,
  ReachedChange,
} from "./change-feed.port";

export class InMemoryChangeFeedAdapter
  implements ChangeFeedPort, ChangeFeedLifecycle
{
  readonly #listeners: ((reached: ReachedChange) => void)[] = [];

  #running = false;

  public onReached(listener: (reached: ReachedChange) => void): void {
    this.#listeners.push(listener);
  }

  public start(): Promise<void> {
    this.#running = true;
    return Promise.resolve();
  }

  public stop(): Promise<void> {
    this.#running = false;
    return Promise.resolve();
  }

  public emit(reached: ReachedChange): void {
    if (!this.#running) {
      return;
    }
    for (const listener of this.#listeners) {
      listener(reached);
    }
  }
}
