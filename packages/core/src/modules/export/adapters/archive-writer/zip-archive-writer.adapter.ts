import { randomUUID } from "node:crypto";
import { link, mkdir, rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join } from "node:path";

import { shownPath } from "@repo/core/libs/paths/shown-path";
import type {
  ArchiveWriterPort,
  ArchiveWriting,
  WrittenArchive,
} from "@repo/core/modules/export/adapters/archive-writer/archive-writer.port";
import type { YazlClient } from "@repo/core/modules/export/adapters/archive-writer/yazl.client";
import type { ExportNameDomainService } from "@repo/core/modules/export/domain/services/export-name/export-name.domain-service";

const DOWNLOADS = "Downloads";
const MAX_COPIES = 1000;

function isTaken(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "EEXIST";
}

export class ZipArchiveWriterAdapter implements ArchiveWriterPort {
  public constructor(
    private readonly yazl: YazlClient,
    private readonly naming: ExportNameDomainService,
  ) {}

  public async open(name: string): Promise<ArchiveWriting> {
    const folder = this.folder();
    await mkdir(folder, { recursive: true });
    const partial = join(folder, `${name}.${randomUUID()}.partial`);
    const zip = await this.yazl.stream(partial);
    return {
      add: ({ path, bytes }) => zip.add(path, bytes),
      close: async () => {
        await zip.finish();
        return this.place({ partial, name });
      },
      abort: async () => {
        await zip.destroy();
        await rm(partial, { force: true });
      },
    };
  }

  public async locate(name: string): Promise<string | null> {
    if (name === "" || basename(name) !== name || name.startsWith(".")) {
      return null;
    }
    const path = join(this.folder(), name);
    const found = await stat(path).catch(() => null);
    return found?.isFile() === true ? path : null;
  }

  private async place({
    partial,
    name,
  }: {
    partial: string;
    name: string;
  }): Promise<WrittenArchive> {
    for (let copy = 1; copy <= MAX_COPIES; copy += 1) {
      const path = join(this.folder(), this.naming.copyOf(name, copy));
      const placed = await link(partial, path).then(
        () => true,
        (error: unknown) => {
          if (isTaken(error)) {
            return false;
          }
          throw error;
        },
      );
      if (placed) {
        await rm(partial, { force: true });
        return {
          name: basename(path),
          shownPath: shownPath({ path, home: homedir() }),
        };
      }
    }
    throw new Error("no free name is left for the export in Downloads");
  }

  private folder(): string {
    return join(homedir(), DOWNLOADS);
  }
}
