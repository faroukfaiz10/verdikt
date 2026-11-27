import { Query } from "@nestjs/cqrs";
import type { WorktreeFileListResponseDto } from "@repo/core/modules/document/queries/list-worktree-files/list-worktree-files.response.dto";

export interface ListWorktreeFilesProps {
  taskId: string;
}

export class ListWorktreeFilesQuery extends Query<WorktreeFileListResponseDto> {
  public constructor(public readonly props: ListWorktreeFilesProps) {
    super();
  }
}
