import { Query } from "@nestjs/cqrs";
import type { GetSyncStatusResponseDto } from "@repo/core/modules/sync/queries/get-sync-status/get-sync-status.response.dto";

export class GetSyncStatusQuery extends Query<GetSyncStatusResponseDto> {}
