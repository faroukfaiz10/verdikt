import { Inject, Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import { ServerService } from "@repo/core/modules/server/server.service";
import {
  type TaskResponseDto,
  TaskService,
} from "@repo/core/modules/task/task.service";
import { StartMemberSessionCommand } from "@repo/core/modules/team/commands/start-member-session/start-member-session.command";
import {
  SHARED_FOLDER_REPOSITORY,
  type SharedFolderRepositoryPort,
} from "@repo/core/modules/team/database/shared-folder/shared-folder.repository.port";
import { SharedFolderAggregate } from "@repo/core/modules/team/domain/shared-folder/shared-folder.aggregate";
import { MemberTaskGoneException } from "@repo/core/modules/team/domain/shared-folder/shared-folder.exceptions";
import { BoardService } from "@repo/core/modules/team/services/board/board.service";
import { SharedFolderContentService } from "@repo/core/modules/team/services/shared-folder/shared-folder-content.service";

@CommandHandler(StartMemberSessionCommand)
@Injectable()
export class StartMemberSessionCommandHandler implements ICommandHandler<StartMemberSessionCommand> {
  public constructor(
    @Inject(SHARED_FOLDER_REPOSITORY)
    private readonly folders: SharedFolderRepositoryPort,
    private readonly board: BoardService,
    private readonly server: ServerService,
    private readonly content: SharedFolderContentService,
    private readonly tasks: TaskService,
    private readonly clock: ClockService,
  ) {}

  public async execute({
    props,
  }: StartMemberSessionCommand): Promise<TaskResponseDto> {
    const { memberTaskId, task } = props;
    const [detail, membership] = await Promise.all([
      this.board.task(memberTaskId),
      this.server.membership(),
    ]);
    if (detail?.task.archivedAt !== null || membership === null) {
      throw new MemberTaskGoneException(
        "The member task is archived or no longer on this Mac",
      );
    }
    const created = await this.tasks.create(task, {
      sharedFolder: () => this.content.of(memberTaskId),
    });
    await this.folders.save(
      SharedFolderAggregate.link({
        taskId: created.id,
        memberTaskId,
        memberId: detail.member.id,
        memberName: detail.member.name,
        memberTaskTitle: detail.task.title,
        orgId: membership.organisationId,
        at: this.clock.now(),
      }),
    );
    return created;
  }
}
