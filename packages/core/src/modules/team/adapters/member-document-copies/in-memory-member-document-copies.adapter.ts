import type {
  MemberDocumentCopiesPort,
  MemberDocumentCopyPlace,
  MemberDocumentCopyTask,
} from "@repo/core/modules/team/adapters/member-document-copies/member-document-copies.port";
import {
  copyFileOf,
  taskFolderOf,
} from "@repo/core/modules/team/adapters/member-document-copies/member-document-copy-path.mapper";

interface HeldTask extends MemberDocumentCopyTask {
  files: Map<string, Uint8Array>;
}

export class InMemoryMemberDocumentCopiesAdapter implements MemberDocumentCopiesPort {
  readonly #tasks = new Map<string, HeldTask>();

  public constructor(private readonly root = "/fake/shared-documents") {}

  public read(place: MemberDocumentCopyPlace): Promise<Uint8Array | null> {
    return Promise.resolve().then(() => {
      const file = copyFileOf(this.root, place);
      const bytes = this.#tasks.get(this.folderOf(place))?.files.get(file);
      return bytes === undefined ? null : Uint8Array.from(bytes);
    });
  }

  public write(
    place: MemberDocumentCopyPlace,
    bytes: Uint8Array,
  ): Promise<void> {
    return Promise.resolve().then(() => {
      const file = copyFileOf(this.root, place);
      const folder = this.folderOf(place);
      const held = this.#tasks.get(folder) ?? {
        orgId: place.orgId,
        taskId: place.taskId,
        files: new Map<string, Uint8Array>(),
      };
      held.files.set(file, Uint8Array.from(bytes));
      this.#tasks.set(folder, held);
      return undefined;
    });
  }

  public pathOf(place: MemberDocumentCopyPlace): Promise<string | null> {
    return Promise.resolve().then(() => {
      const file = copyFileOf(this.root, place);
      return this.#tasks.get(this.folderOf(place))?.files.has(file) === true
        ? file
        : null;
    });
  }

  public remove(place: MemberDocumentCopyPlace): Promise<void> {
    return Promise.resolve().then(() => {
      const file = copyFileOf(this.root, place);
      this.#tasks.get(this.folderOf(place))?.files.delete(file);
      return undefined;
    });
  }

  public removeTask(task: MemberDocumentCopyTask): Promise<void> {
    return Promise.resolve().then(() => {
      this.#tasks.delete(this.folderOf(task));
      return undefined;
    });
  }

  public kept(): Promise<MemberDocumentCopyTask[]> {
    return Promise.resolve(
      [...this.#tasks.values()].map(({ orgId, taskId }) => ({ orgId, taskId })),
    );
  }

  private folderOf(task: MemberDocumentCopyTask): string {
    return taskFolderOf(this.root, task);
  }
}
