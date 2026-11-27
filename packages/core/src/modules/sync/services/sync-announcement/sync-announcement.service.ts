import { Injectable } from "@nestjs/common";
import {
  FILE_READS_AT_ONCE,
  inBatches,
} from "@repo/core/libs/async/in-batches";
import { CommentService } from "@repo/core/modules/comment/comment.service";
import { DocumentService } from "@repo/core/modules/document/document.service";
import type { GetSyncAnnouncementResponseDto } from "@repo/core/modules/sync/queries/get-sync-announcement/get-sync-announcement.response.dto";
import { TaskService } from "@repo/core/modules/task/task.service";

@Injectable()
export class SyncAnnouncementService {
  public constructor(
    private readonly tasks: TaskService,
    private readonly documents: DocumentService,
    private readonly comments: CommentService,
  ) {}

  public async counts(): Promise<GetSyncAnnouncementResponseDto> {
    const tasks = await this.tasks.shareable();
    const perTask = await inBatches(tasks, {
      size: FILE_READS_AT_ONCE,
      map: (task) => this.documents.countShareable(task),
    });
    return {
      tasks: tasks.length,
      documents: perTask.reduce((sum, count) => sum + count, 0),
      comments: await this.comments.count({
        taskIds: tasks.map((task) => task.taskId),
      }),
    };
  }
}
