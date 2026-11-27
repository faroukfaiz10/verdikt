import { Injectable } from "@nestjs/common";
import {
  FILE_READS_AT_ONCE,
  inBatches,
} from "@repo/core/libs/async/in-batches";
import { DocumentService } from "@repo/core/modules/document/document.service";
import type { DocumentReadInput } from "@repo/core/modules/shareable-document/domain/document/document.types";
import {
  ShareableDocumentDomainService,
  type TaskDocumentScope,
} from "@repo/core/modules/shareable-document/domain/services/shareable-document/shareable-document.domain-service";
import type { ShareableTask } from "@repo/core/modules/task/task.service";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";

export interface DocumentSourceFile {
  path: string;
  stamp: string;
}

export interface DocumentSourceRead extends DocumentReadInput {
  maxBytes: number;
}

export interface DocumentSourceBytes {
  bytes: Uint8Array;
  complete: boolean;
  stamp: string;
}

interface Stated {
  size: number;
  modifiedAt: Date;
}

function stampOf({ size, modifiedAt }: Stated): string {
  return `${modifiedAt.getTime()}:${size}`;
}

@Injectable()
export class DocumentSourceService {
  public constructor(
    private readonly worktrees: WorktreeService,
    private readonly documents: DocumentService,
    private readonly shareable: ShareableDocumentDomainService,
  ) {}

  public async files({
    taskId,
    archived,
  }: ShareableTask): Promise<DocumentSourceFile[] | null> {
    if (
      archived ||
      (await this.worktrees.taskFolderPresence(taskId)) !== "present"
    ) {
      return null;
    }
    const [scope, names] = await Promise.all([
      this.scopeOf(taskId),
      this.worktrees.taskFolderNames({
        taskId,
        extensions: this.documents.extensions,
      }),
    ]);
    if (scope === null) {
      return null;
    }
    const paths = [
      ...new Set([
        ...names.map((name) => `${scope.folder}/${name}`),
        ...scope.added,
      ]),
    ].filter((path) => this.shareable.isTaskDocument(scope, path));
    const stated = await inBatches(paths, {
      size: FILE_READS_AT_ONCE,
      map: async (path) => ({
        path,
        file: await this.worktrees.readFile(taskId, {
          path,
          maxBytes: 0,
          sniffBytes: 0,
        }),
      }),
    });
    return stated.flatMap(({ path, file }) =>
      file === null ? [] : [{ path, stamp: stampOf(file) }],
    );
  }

  public async count(task: ShareableTask): Promise<number> {
    const named = {
      taskId: task.taskId,
      extensions: this.documents.extensions,
    };
    const kept = task.archived
      ? await this.worktrees.keptTaskFolderNames(named)
      : null;
    if (kept !== null) {
      return kept.length;
    }
    const files = task.archived ? null : await this.files(task);
    return (
      files?.length ?? (await this.worktrees.taskFolderNames(named)).length
    );
  }

  public async restorable<Listed extends { path: string }>(
    taskId: string,
    listed: readonly Listed[],
  ): Promise<Listed[] | null> {
    const scope = await this.scopeOf(taskId);
    return scope === null
      ? null
      : listed.filter(({ path }) => this.shareable.isTaskDocument(scope, path));
  }

  public async read({
    taskId,
    path,
    maxBytes,
  }: DocumentSourceRead): Promise<DocumentSourceBytes | null> {
    const file = await this.worktrees.readFile(taskId, {
      path,
      maxBytes,
      sniffBytes: 0,
    });
    return file === null
      ? null
      : { bytes: file.bytes, complete: file.complete, stamp: stampOf(file) };
  }

  public async keptFiles(taskId: string): Promise<string[] | null> {
    const [kept, addedPaths] = await Promise.all([
      this.worktrees.keptFiles(taskId),
      this.documents.addedPaths(taskId),
    ]);
    if (kept === null) {
      return null;
    }
    const added = new Set(addedPaths);
    const { taskFolder } = kept;
    return kept.paths.filter((path) =>
      taskFolder === null
        ? added.has(path)
        : this.shareable.isTaskDocument({ folder: taskFolder, added }, path),
    );
  }

  public readKept(input: DocumentSourceRead): Promise<Uint8Array | null> {
    return this.worktrees.readKeptDocument(input);
  }

  private async scopeOf(taskId: string): Promise<TaskDocumentScope | null> {
    const [folder, added] = await Promise.all([
      this.worktrees.taskFolderOf(taskId),
      this.documents.addedPaths(taskId),
    ]);
    return folder === null ? null : { folder, added: new Set(added) };
  }
}
