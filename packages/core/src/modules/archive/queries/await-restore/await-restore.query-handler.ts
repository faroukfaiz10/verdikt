import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ArchiveService } from "@repo/core/modules/archive/archive.service";
import { AwaitRestoreQuery } from "@repo/core/modules/archive/queries/await-restore/await-restore.query";
import type { AwaitRestoreResponseDto } from "@repo/core/modules/archive/queries/await-restore/await-restore.response.dto";

@QueryHandler(AwaitRestoreQuery)
@Injectable()
export class AwaitRestoreQueryHandler implements IQueryHandler<AwaitRestoreQuery> {
  public constructor(private readonly archives: ArchiveService) {}

  public execute({
    props,
  }: AwaitRestoreQuery): Promise<AwaitRestoreResponseDto> {
    return this.archives.restoreSettled(props.taskId);
  }
}
