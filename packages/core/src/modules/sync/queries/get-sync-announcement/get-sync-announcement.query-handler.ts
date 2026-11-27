import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSyncAnnouncementQuery } from "@repo/core/modules/sync/queries/get-sync-announcement/get-sync-announcement.query";
import type { GetSyncAnnouncementResponseDto } from "@repo/core/modules/sync/queries/get-sync-announcement/get-sync-announcement.response.dto";
import { SyncAnnouncementService } from "@repo/core/modules/sync/services/sync-announcement/sync-announcement.service";

@QueryHandler(GetSyncAnnouncementQuery)
@Injectable()
export class GetSyncAnnouncementQueryHandler implements IQueryHandler<GetSyncAnnouncementQuery> {
  public constructor(private readonly announcements: SyncAnnouncementService) {}

  public execute(
    _query: GetSyncAnnouncementQuery,
  ): Promise<GetSyncAnnouncementResponseDto> {
    return this.announcements.counts();
  }
}
