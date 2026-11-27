import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ListWorktreeFilesQuery } from "@repo/core/modules/document/queries/list-worktree-files/list-worktree-files.query";
import type { WorktreeFileListResponseDto } from "@repo/core/modules/document/queries/list-worktree-files/list-worktree-files.response.dto";
import { WorktreeFileListService } from "@repo/core/modules/document/services/worktree-file-list/worktree-file-list.service";

@QueryHandler(ListWorktreeFilesQuery)
@Injectable()
export class ListWorktreeFilesQueryHandler implements IQueryHandler<ListWorktreeFilesQuery> {
  public constructor(private readonly files: WorktreeFileListService) {}

  public execute({
    props,
  }: ListWorktreeFilesQuery): Promise<WorktreeFileListResponseDto> {
    return this.files.listFiles(props.taskId);
  }
}
