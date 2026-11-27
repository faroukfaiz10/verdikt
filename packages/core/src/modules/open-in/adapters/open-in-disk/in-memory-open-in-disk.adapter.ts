import { normalize } from "node:path";

import { shownPath } from "@repo/core/libs/paths/shown-path";
import type {
  OpenInDiskPort,
  ResolvedPath,
} from "@repo/core/modules/open-in/adapters/open-in-disk/open-in-disk.port";

export const IN_MEMORY_OPEN_IN_HOME = "/fake/home";

const MAX_LINKS = 40;

type Entry = { kind: "file" | "directory" } | { kind: "link"; target: string };

export class InMemoryOpenInDiskAdapter implements OpenInDiskPort {
  private readonly entries = new Map<string, Entry>();

  public addFolder(path: string): void {
    this.entries.set(normalize(path), { kind: "directory" });
  }

  public addFile(path: string): void {
    this.entries.set(normalize(path), { kind: "file" });
  }

  public addLink(path: string, target: string): void {
    this.entries.set(normalize(path), { kind: "link", target });
  }

  public remove(path: string): void {
    this.entries.delete(normalize(path));
  }

  public resolve(path: string): Promise<ResolvedPath | null> {
    let real = normalize(path);
    for (let hops = 0; hops < MAX_LINKS; hops += 1) {
      const entry = this.entries.get(real) ?? null;
      if (entry === null) {
        return Promise.resolve(null);
      }
      if (entry.kind !== "link") {
        return Promise.resolve({ real, kind: entry.kind });
      }
      real = normalize(entry.target);
    }
    return Promise.resolve(null);
  }

  public shown(path: string): string {
    return shownPath({ path, home: IN_MEMORY_OPEN_IN_HOME });
  }
}
