export class SizedLru {
  readonly #sizes = new Map<string, number>();
  #held = 0;

  public constructor(private readonly capacity: number) {}

  public get held(): number {
    return this.#held;
  }

  public has(key: string): boolean {
    return this.#sizes.has(key);
  }

  public touch(key: string): boolean {
    const size = this.#sizes.get(key);
    if (size === undefined) {
      return false;
    }
    this.#sizes.delete(key);
    this.#sizes.set(key, size);
    return true;
  }

  public add(key: string, size: number): string[] {
    this.delete(key);
    this.#sizes.set(key, size);
    this.#held += size;
    const leaving: string[] = [];
    for (const [oldest, held] of this.#sizes) {
      if (this.#held <= this.capacity || oldest === key) {
        break;
      }
      this.#sizes.delete(oldest);
      this.#held -= held;
      leaving.push(oldest);
    }
    return leaving;
  }

  public delete(key: string): boolean {
    const size = this.#sizes.get(key);
    if (size === undefined) {
      return false;
    }
    this.#sizes.delete(key);
    this.#held -= size;
    return true;
  }
}
