import { Inject, Injectable } from "@nestjs/common";
import { KeyedQueue } from "@repo/core/libs/async/keyed-queue";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import {
  SHARED_FOLDER_REPOSITORY,
  type SharedFolderRepositoryPort,
} from "@repo/core/modules/team/database/shared-folder/shared-folder.repository.port";
import type { SharedFolderAggregate } from "@repo/core/modules/team/domain/shared-folder/shared-folder.aggregate";
import { BoardService } from "@repo/core/modules/team/services/board/board.service";
import { SharedFolderContentService } from "@repo/core/modules/team/services/shared-folder/shared-folder-content.service";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";

@Injectable()
export class SharedFolderService {
  readonly #signatures = new Map<string, string>();
  readonly #waiting = new Set<string>();
  readonly #queue = new KeyedQueue();
  private readonly logger: LoggerPort;

  public constructor(
    @Inject(SHARED_FOLDER_REPOSITORY)
    private readonly folders: SharedFolderRepositoryPort,
    private readonly board: BoardService,
    private readonly content: SharedFolderContentService,
    private readonly worktrees: WorktreeService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "team" });
    board.follow((taskIds) => {
      void this.rewrite(taskIds);
    });
  }

  public async rewrite(taskIds: readonly string[] | null): Promise<void> {
    try {
      const folders = await this.folders.findAll();
      const touched = taskIds === null ? null : new Set(taskIds);
      await Promise.all(
        folders
          .filter(
            ({ memberTaskId }) => touched === null || touched.has(memberTaskId),
          )
          .map((folder) =>
            this.queued(folder.taskId, () => this.written(folder)),
          ),
      );
    } catch (error) {
      this.logger.warn("the shared folders could not be rewritten", {
        err: error,
      });
    }
  }

  public async retry(): Promise<void> {
    await Promise.all(
      [...this.#waiting].map((taskId) =>
        this.queued(taskId, async () => {
          if (this.#waiting.has(taskId)) {
            await this.found(taskId);
          }
        }),
      ),
    );
  }

  public restored(taskId: string): Promise<void> {
    return this.queued(taskId, async () => {
      this.#signatures.delete(taskId);
      await this.found(taskId);
    });
  }

  private queued(taskId: string, work: () => Promise<void>): Promise<void> {
    return this.#queue.run(taskId, work).catch((error: unknown) => {
      this.logger.warn("a shared folder could not be rewritten", {
        err: error,
        taskId,
      });
    });
  }

  private async found(taskId: string): Promise<void> {
    const folder = await this.folders.getById(taskId);
    if (folder !== null) {
      await this.written(folder);
    }
  }

  private async written({
    taskId,
    memberTaskId,
  }: SharedFolderAggregate): Promise<void> {
    const detail = await this.board.task(memberTaskId);
    if (detail === null) {
      this.#signatures.delete(taskId);
      this.#waiting.delete(taskId);
      return;
    }
    const signature = this.content.signatureOf(detail);
    if (this.#signatures.get(taskId) === signature) {
      return;
    }
    this.#signatures.delete(taskId);
    const content = await this.content.ofDetail(detail);
    const written = await this.worktrees.writeSharedFolder({
      taskId,
      content,
    });
    if (written === null) {
      return;
    }
    if (content.kept.length > 0) {
      this.#waiting.add(taskId);
      return;
    }
    this.#waiting.delete(taskId);
    this.#signatures.set(taskId, signature);
  }
}
