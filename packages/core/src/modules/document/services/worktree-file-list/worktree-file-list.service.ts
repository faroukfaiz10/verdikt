import { Injectable, type OnModuleInit } from "@nestjs/common";
import { CoalescedRun } from "@repo/core/libs/async/coalesced-run";
import {
  type VersionedChange,
  VersionedStream,
} from "@repo/core/libs/async/versioned-stream";
import type { WorktreeFileListResponseDto } from "@repo/core/modules/document/queries/list-worktree-files/list-worktree-files.response.dto";
import {
  type TaskFolderSignalHandler,
  TaskFolderSignalService,
} from "@repo/core/modules/document/services/task-folder-signal/task-folder-signal.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import {
  type WorktreeFileListing,
  WorktreeService,
} from "@repo/core/modules/worktree/worktree.service";

export interface WatchWorktreeFilesInput {
  taskId: string;
  after: number;
}

export interface WatchWorktreeFilesOptions {
  signal?: AbortSignal | undefined;
}

type ListOutcome = "listed" | "unready" | "failed";

interface Scanned {
  outcome: ListOutcome;
  listing: WorktreeFileListing | null;
}

interface Listed {
  taskId: string;
  viewers: number;
  turns: number;
  files: VersionedStream<WorktreeFileListing>;
  scans: CoalescedRun;
  outcome: ListOutcome | null;
}

const MAX_UNVIEWED_LISTS = 8;
const NOT_READY: WorktreeFileListResponseDto = {
  files: [],
  truncated: false,
  next: 0,
};

function sameListing(
  shown: WorktreeFileListing,
  listing: WorktreeFileListing,
): boolean {
  return (
    shown.truncated === listing.truncated &&
    shown.files.length === listing.files.length &&
    shown.files.every((file, index) => file === listing.files[index])
  );
}

function responseOf({
  value,
  next,
}: VersionedChange<WorktreeFileListing>): WorktreeFileListResponseDto {
  return { files: value.files, truncated: value.truncated, next };
}

@Injectable()
export class WorktreeFileListService
  implements TaskFolderSignalHandler, OnModuleInit
{
  private readonly listed = new Map<string, Listed>();
  private readonly logger: LoggerPort;

  public constructor(
    private readonly worktrees: WorktreeService,
    private readonly signals: TaskFolderSignalService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "document" });
  }

  public onModuleInit(): void {
    this.signals.handle(this);
  }

  public async listFiles(taskId: string): Promise<WorktreeFileListResponseDto> {
    const listed = this.use(taskId);
    const known = listed.files.latest;
    if (known !== null) {
      this.signals.runBehind(() => this.scanWhenOn(listed));
      return responseOf(known);
    }
    await this.scanWhenOn(listed);
    const scanned = listed.files.latest;
    if (scanned !== null) {
      return responseOf(scanned);
    }
    if (listed.outcome === "failed") {
      throw new Error("the files of the worktree could not be listed");
    }
    return NOT_READY;
  }

  public async *watchFiles(
    { taskId, after }: WatchWorktreeFilesInput,
    { signal }: WatchWorktreeFilesOptions,
  ): AsyncGenerator<WorktreeFileListResponseDto> {
    const listed = this.use(taskId);
    listed.viewers += 1;
    this.signals.runBehind(() => this.scanWhenOn(listed));
    try {
      for await (const change of listed.files.changes({ after, signal })) {
        yield responseOf(change);
      }
    } finally {
      listed.viewers -= 1;
      this.evict();
    }
  }

  public async rescan(taskId: string): Promise<void> {
    await this.listed.get(taskId)?.scans.run();
  }

  public turnOff(taskId: string): Promise<void> {
    const listed = this.listed.get(taskId) ?? null;
    if (listed === null) {
      return Promise.resolve();
    }
    listed.turns += 1;
    listed.scans = this.scansOf(listed);
    if (listed.viewers === 0) {
      this.listed.delete(taskId);
      return Promise.resolve();
    }
    listed.files.forget();
    listed.outcome = null;
    return Promise.resolve();
  }

  private scanWhenOn(listed: Listed): Promise<void> {
    return this.signals.whenOn(listed.taskId, () => listed.scans.run());
  }

  private use(taskId: string): Listed {
    const listed = this.listed.get(taskId) ?? this.unlisted(taskId);
    this.listed.delete(taskId);
    this.listed.set(taskId, listed);
    this.evict();
    return listed;
  }

  private unlisted(taskId: string): Listed {
    const listed: Listed = {
      taskId,
      viewers: 0,
      turns: 0,
      files: new VersionedStream({ same: sameListing }),
      scans: new CoalescedRun(() => this.scanOn(listed, 0)),
      outcome: null,
    };
    return listed;
  }

  private scansOf(listed: Listed): CoalescedRun {
    const turns = listed.turns;
    return new CoalescedRun(() => this.scanOn(listed, turns));
  }

  private async scanOn(listed: Listed, turns: number): Promise<void> {
    if (listed.turns !== turns) {
      return;
    }
    const scanned = await this.scan(listed.taskId);
    if (listed.turns === turns) {
      this.record(listed, scanned);
    }
  }

  private evict(): void {
    const unviewed = [...this.listed.values()].filter(
      (listed) => listed.viewers === 0,
    );
    for (const listed of unviewed.slice(
      0,
      Math.max(0, unviewed.length - MAX_UNVIEWED_LISTS),
    )) {
      this.listed.delete(listed.taskId);
    }
  }

  private record(listed: Listed, { outcome, listing }: Scanned): void {
    listed.outcome = outcome;
    if (listing !== null) {
      listed.files.publish(listing);
    }
  }

  private async scan(taskId: string): Promise<Scanned> {
    try {
      const listing = await this.worktrees.listFiles(taskId);
      if (listing !== null) {
        return { outcome: "listed", listing };
      }
      if ((await this.worktrees.placeOf(taskId)) === null) {
        return { outcome: "unready", listing: null };
      }
      this.logger.warn("the files of a worktree could not be listed");
    } catch (error) {
      this.logger.error("the files of a worktree could not be listed", {
        err: error,
      });
    }
    return { outcome: "failed", listing: null };
  }
}
