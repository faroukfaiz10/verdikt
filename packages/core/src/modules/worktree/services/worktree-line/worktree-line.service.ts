import { Injectable } from "@nestjs/common";

@Injectable()
export class WorktreeLineService {
  private readonly lines = new Map<string, Promise<void>>();

  public run<T>(key: string, work: () => Promise<T>): Promise<T> {
    const previous = this.lines.get(key) ?? Promise.resolve();
    const running = previous.then(work);
    const settled = running.then(
      () => undefined,
      () => undefined,
    );
    this.lines.set(key, settled);
    void settled.then(() => {
      if (this.lines.get(key) === settled) {
        this.lines.delete(key);
      }
    });
    return running;
  }
}
