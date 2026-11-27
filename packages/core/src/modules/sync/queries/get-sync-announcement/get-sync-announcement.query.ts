import { Query } from "@nestjs/cqrs";
import type { GetSyncAnnouncementResponseDto } from "@repo/core/modules/sync/queries/get-sync-announcement/get-sync-announcement.response.dto";

export class GetSyncAnnouncementQuery extends Query<GetSyncAnnouncementResponseDto> {}
