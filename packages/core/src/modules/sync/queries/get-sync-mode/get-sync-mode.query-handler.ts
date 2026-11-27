import { Inject, Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import {
  SYNC_PORT,
  type SyncPort,
} from "@repo/core/modules/sync/adapters/sync/sync.port";
import { GetSyncModeQuery } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.query";
import type { GetSyncModeResponseDto } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.response.dto";

@QueryHandler(GetSyncModeQuery)
@Injectable()
export class GetSyncModeQueryHandler implements IQueryHandler<GetSyncModeQuery> {
  public constructor(@Inject(SYNC_PORT) private readonly sync: SyncPort) {}

  public async execute(
    _query: GetSyncModeQuery,
  ): Promise<GetSyncModeResponseDto> {
    return { mode: await this.sync.mode() };
  }
}
