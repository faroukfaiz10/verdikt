import { extname } from "node:path";

import { Inject, Injectable } from "@nestjs/common";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import {
  OUTSIDE_DOCUMENT_REPOSITORY,
  type OutsideDocumentRepositoryPort,
} from "@repo/core/modules/document/database/outside-document/outside-document.repository.port";
import { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import {
  DocumentKindRefusedException,
  DocumentNotInTaskException,
} from "@repo/core/modules/document/domain/outside-document/outside-document.exceptions";
import { DocumentListDomainService } from "@repo/core/modules/document/domain/services/document-list/document-list.domain-service";
import { TaskFolderSignalService } from "@repo/core/modules/document/services/task-folder-signal/task-folder-signal.service";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";

export interface TaskOutsideDocuments {
  added: OutsideDocumentAggregate[];
  offers: OutsideDocumentAggregate[];
}

@Injectable()
export class OutsideDocumentService {
  public constructor(
    @Inject(OUTSIDE_DOCUMENT_REPOSITORY)
    private readonly documents: OutsideDocumentRepositoryPort,
    private readonly worktrees: WorktreeService,
    private readonly documentList: DocumentListDomainService,
    private readonly signals: TaskFolderSignalService,
    private readonly clock: ClockService,
  ) {}

  public async add(taskId: string, path: string): Promise<void> {
    if (!this.isDocument(path)) {
      throw new DocumentKindRefusedException(
        "only a Markdown or an HTML file can be added to the documents",
      );
    }
    const located = await this.worktrees.locateFile(taskId, { path });
    if (located === null) {
      throw new DocumentNotInTaskException(
        "the file is not a file of the task's worktree",
      );
    }
    if (located.taskDocument) {
      return;
    }
    const at = this.clock.now();
    const known = await this.outsideDocumentAt(taskId, located.path);
    if (known === null) {
      await this.documents.save(
        OutsideDocumentAggregate.add({ taskId, path: located.path, at }),
      );
    } else {
      known.add(at);
      await this.documents.save(known);
    }
    await this.signals.rescan(taskId);
  }

  public async written(taskId: string, absolutePath: string): Promise<void> {
    if (!this.isDocument(absolutePath)) {
      return;
    }
    const located = await this.worktrees.locateFile(taskId, { absolutePath });
    if (
      located === null ||
      located.taskDocument ||
      !this.isDocument(located.path)
    ) {
      return;
    }
    const at = this.clock.now();
    const known = await this.outsideDocumentAt(taskId, located.path);
    if (known === null) {
      await this.documents.save(
        OutsideDocumentAggregate.offer({ taskId, path: located.path, at }),
      );
    } else {
      known.written(at);
      await this.documents.save(known);
    }
    await this.signals.rescan(taskId);
  }

  public async dismiss(taskId: string, path: string): Promise<void> {
    const offer = await this.outsideDocumentAt(taskId, path);
    if (offer?.state !== "offered") {
      return;
    }
    offer.dismiss(this.clock.now());
    await this.documents.save(offer);
    await this.signals.rescan(taskId);
  }

  public async removeAdded(taskId: string, path: string): Promise<void> {
    const located = await this.worktrees.locateFile(taskId, { path });
    const added = await this.outsideDocumentAt(taskId, located?.path ?? path);
    if (added === null) {
      return;
    }
    const undone = added.undoAdd(this.clock.now());
    if (undone === "unchanged") {
      return;
    }
    await (undone === "forgotten"
      ? this.documents.delete(added)
      : this.documents.save(added));
    await this.signals.rescan(taskId);
  }

  public async of(taskId: string): Promise<TaskOutsideDocuments> {
    const outside = await this.documents.findByTask(taskId);
    return {
      added: outside.filter((document) => document.state === "added"),
      offers: outside.filter((document) => document.state === "offered"),
    };
  }

  private async outsideDocumentAt(
    taskId: string,
    path: string,
  ): Promise<OutsideDocumentAggregate | null> {
    const outside = await this.documents.findByTask(taskId);
    return outside.find((document) => document.path === path) ?? null;
  }

  private isDocument(path: string): boolean {
    return this.documentList.extensions.includes(extname(path).toLowerCase());
  }
}
