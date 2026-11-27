import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ArchiveService } from "@repo/core/modules/archive/archive.service";
import { GetRestoreRunQuery } from "@repo/core/modules/archive/queries/get-restore-run/get-restore-run.query";
import type { RestoreRunSnapshotResponseDto } from "@repo/core/modules/archive/queries/get-restore-run/get-restore-run.response.dto";

@QueryHandler(GetRestoreRunQuery)
@Injectable()
export class GetRestoreRunQueryHandler implements IQueryHandler<GetRestoreRunQuery> {
  public constructor(private readonly archives: ArchiveService) {}

  public execute({
    props,
  }: GetRestoreRunQuery): Promise<RestoreRunSnapshotResponseDto> {
    return this.archives.restoreRun(props.taskId);
  }
}
