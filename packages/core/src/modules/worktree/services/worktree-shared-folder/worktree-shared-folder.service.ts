import { dirname } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { Inject, Injectable } from "@nestjs/common";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import {
  SHARED_FOLDER_DISK_PORT,
  type SharedFolderContent,
  type SharedFolderDiskPort,
  type SharedFolderWritten,
} from "@repo/core/modules/worktree/adapters/shared-folder-disk/shared-folder-disk.port";
import {
  WORKTREE_REPOSITORY,
  type WorktreeRepositoryPort,
} from "@repo/core/modules/worktree/database/worktree/worktree.repository.port";
import { WorktreeLineService } from "@repo/core/modules/worktree/services/worktree-line/worktree-line.service";

export const SHARED_FOLDER_WAIT_MS = 10_000;

const LATE = Symbol("late");

export type SharedFolderProvider = () => Promise<SharedFolderContent | null>;

export interface WriteSharedFolderInput {
  taskId: string;
  content: SharedFolderContent;
}

@Injectable()
export class WorktreeSharedFolderService {
  private readonly logger: LoggerPort;

  public constructor(
    @Inject(WORKTREE_REPOSITORY)
    private readonly worktrees: WorktreeRepositoryPort,
    @Inject(SHARED_FOLDER_DISK_PORT)
    private readonly disk: SharedFolderDiskPort,
    private readonly line: WorktreeLineService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "worktree" });
  }

  public readSafely(
    provider: SharedFolderProvider,
  ): Promise<SharedFolderContent | null> {
    return Promise.resolve()
      .then(provider)
      .catch((error: unknown) => {
        this.logger.warn("the shared folder could not be read", {
          err: error,
        });
        return null;
      });
  }

  public async writeAtCreation(
    worktreePath: string,
    reading: Promise<SharedFolderContent | null>,
  ): Promise<void> {
    const stop = new AbortController();
    const content = await Promise.race([
      reading,
      delay(SHARED_FOLDER_WAIT_MS, LATE, { signal: stop.signal }).catch(
        () => null,
      ),
    ]);
    stop.abort();
    if (content === LATE) {
      this.logger.warn("the shared folder took too long to read");
      return;
    }
    if (content === null) {
      this.logger.warn("the worktree starts without its shared folder");
      return;
    }
    await this.disk.write({ worktreePath, content }).catch((error: unknown) => {
      this.logger.warn("the shared folder could not be written", {
        err: error,
      });
    });
  }

  public async write({
    taskId,
    content,
  }: WriteSharedFolderInput): Promise<SharedFolderWritten | null> {
    const queued = await this.readyPath(taskId);
    if (queued === null) {
      return null;
    }
    return this.line.run(dirname(queued), async () => {
      const worktreePath = await this.readyPath(taskId);
      return worktreePath === null
        ? null
        : this.disk.write({ worktreePath, content });
    });
  }

  private async readyPath(taskId: string): Promise<string | null> {
    const worktree = await this.worktrees.getById(taskId);
    return worktree?.isReady() === true ? worktree.path : null;
  }
}
