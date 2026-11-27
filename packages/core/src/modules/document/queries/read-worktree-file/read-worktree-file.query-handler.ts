import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import type { FileContentResponseDto } from "@repo/core/modules/document/queries/read-document/read-document.response.dto";
import { ReadWorktreeFileQuery } from "@repo/core/modules/document/queries/read-worktree-file/read-worktree-file.query";
import { FileContentService } from "@repo/core/modules/document/services/file-content/file-content.service";

@QueryHandler(ReadWorktreeFileQuery)
@Injectable()
export class ReadWorktreeFileQueryHandler implements IQueryHandler<ReadWorktreeFileQuery> {
  public constructor(private readonly files: FileContentService) {}

  public execute({
    props,
  }: ReadWorktreeFileQuery): Promise<FileContentResponseDto | null> {
    return this.files.read(props.taskId, { path: props.path });
  }
}
