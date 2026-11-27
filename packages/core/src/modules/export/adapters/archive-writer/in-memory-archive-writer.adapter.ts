import type {
  ArchiveWriterPort,
  ArchiveWriting,
} from "@repo/core/modules/export/adapters/archive-writer/archive-writer.port";
import type { ExportNameDomainService } from "@repo/core/modules/export/domain/services/export-name/export-name.domain-service";

export const IN_MEMORY_DOWNLOADS = "/fake/home/Downloads";
const SHOWN_DOWNLOADS = "~/Downloads";

export class InMemoryArchiveWriterAdapter implements ArchiveWriterPort {
  private readonly archives = new Map<string, Map<string, Uint8Array>>();
  private readonly writing = new Set<string>();
  private failure: Error | null = null;
  private opened = 0;

  public constructor(private readonly naming: ExportNameDomainService) {}

  public failNext(error = new Error("the disk is full")): void {
    this.failure = error;
  }

  public put(name: string): void {
    this.archives.set(name, new Map());
  }

  public archive(name: string): ReadonlyMap<string, Uint8Array> | null {
    return this.archives.get(name) ?? null;
  }

  public names(): string[] {
    return [...this.archives.keys()];
  }

  public partials(): string[] {
    return [...this.writing];
  }

  public open(name: string): Promise<ArchiveWriting> {
    this.opened += 1;
    const partial = `${name}.${this.opened}.partial`;
    const entries = new Map<string, Uint8Array>();
    this.writing.add(partial);
    return Promise.resolve({
      add: ({ path, bytes }) => {
        const failure = this.failure;
        if (failure !== null) {
          this.failure = null;
          return Promise.reject(failure);
        }
        entries.set(path, bytes);
        return Promise.resolve();
      },
      close: () => {
        const free = this.freeName(name);
        this.archives.set(free, entries);
        this.writing.delete(partial);
        return Promise.resolve({
          name: free,
          shownPath: `${SHOWN_DOWNLOADS}/${free}`,
        });
      },
      abort: () => {
        this.writing.delete(partial);
        return Promise.resolve();
      },
    });
  }

  public locate(name: string): Promise<string | null> {
    return Promise.resolve(
      this.archives.has(name) ? `${IN_MEMORY_DOWNLOADS}/${name}` : null,
    );
  }

  private freeName(name: string): string {
    let copy = 1;
    while (this.archives.has(this.naming.copyOf(name, copy))) {
      copy += 1;
    }
    return this.naming.copyOf(name, copy);
  }
}
