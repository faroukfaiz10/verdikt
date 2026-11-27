import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSyncStatusQuery } from "@repo/core/modules/sync/queries/get-sync-status/get-sync-status.query";
import type { GetSyncStatusResponseDto } from "@repo/core/modules/sync/queries/get-sync-status/get-sync-status.response.dto";
import { SyncStatusService } from "@repo/core/modules/sync/services/sync-status/sync-status.service";

@QueryHandler(GetSyncStatusQuery)
@Injectable()
export class GetSyncStatusQueryHandler implements IQueryHandler<GetSyncStatusQuery> {
  public constructor(private readonly statuses: SyncStatusService) {}

  public execute(
    _query: GetSyncStatusQuery,
  ): Promise<GetSyncStatusResponseDto> {
    return this.statuses.current();
  }
}
