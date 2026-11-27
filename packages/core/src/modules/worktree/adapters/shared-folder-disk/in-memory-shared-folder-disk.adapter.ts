import {
  SHARED_FOLDER_IGNORE,
  type SharedFolderDiskPort,
  type SharedFolderWriteInput,
  type SharedFolderWritten,
} from "@repo/core/modules/worktree/adapters/shared-folder-disk/shared-folder-disk.port";
import type { SharedFolderPathDomainService } from "@repo/core/modules/worktree/domain/services/shared-folder-path/shared-folder-path.domain-service";

export class InMemorySharedFolderDiskAdapter implements SharedFolderDiskPort {
  readonly #worktrees = new Map<string, Map<string, Uint8Array>>();
  public readonly writes: SharedFolderWriteInput[] = [];

  public constructor(private readonly paths: SharedFolderPathDomainService) {}

  public write(input: SharedFolderWriteInput): Promise<SharedFolderWritten> {
    return Promise.resolve().then(() => this.written(input));
  }

  private written(input: SharedFolderWriteInput): SharedFolderWritten {
    const { worktreePath, content } = input;
    this.paths.refuseOutsideTheFolder({
      folder: content.folder,
      paths: [...content.files.map(({ path }) => path), ...content.kept],
    });
    this.writes.push(input);
    const files =
      this.#worktrees.get(worktreePath) ?? new Map<string, Uint8Array>();
    this.#worktrees.set(worktreePath, files);
    if (!files.has(SHARED_FOLDER_IGNORE.name)) {
      files.set(
        SHARED_FOLDER_IGNORE.name,
        new TextEncoder().encode(SHARED_FOLDER_IGNORE.text),
      );
    }
    const prefix = `${content.folder}/`;
    const staying = new Set([
      ...content.files.map(({ path }) => `${prefix}${path}`),
      ...content.kept.map((path) => `${prefix}${path}`),
    ]);
    const leaving = [...files.keys()].filter(
      (path) => path.startsWith(prefix) && !staying.has(path),
    );
    for (const path of leaving) {
      files.delete(path);
    }
    for (const file of content.files) {
      files.set(`${prefix}${file.path}`, Uint8Array.from(file.content));
    }
    return { written: content.files.length, removed: leaving.length };
  }

  public shown(worktreePath: string): Record<string, string> {
    const files = this.#worktrees.get(worktreePath) ?? null;
    if (files === null) {
      return {};
    }
    const decoder = new TextDecoder();
    const shown: Record<string, string> = {};
    for (const [path, content] of files) {
      const segments = path.split("/");
      for (let depth = 1; depth < segments.length; depth += 1) {
        shown[`${segments.slice(0, depth).join("/")}/`] = "";
      }
      shown[path] = decoder.decode(content);
    }
    return shown;
  }
}
