import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSyncModeQuery } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.query";
import type { GetSyncModeResponseDto } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.response.dto";
import { SyncSessionService } from "@repo/core/modules/sync/services/sync-session/sync-session.service";

@QueryHandler(GetSyncModeQuery)
@Injectable()
export class GetSyncModeQueryHandler implements IQueryHandler<GetSyncModeQuery> {
  public constructor(private readonly sync: SyncSessionService) {}

  public async execute(
    _query: GetSyncModeQuery,
  ): Promise<GetSyncModeResponseDto> {
    return { mode: await this.sync.mode() };
  }
}
