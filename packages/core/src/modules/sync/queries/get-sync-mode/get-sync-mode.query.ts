import { Query } from "@nestjs/cqrs";
import type { GetSyncModeResponseDto } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.response.dto";

export class GetSyncModeQuery extends Query<GetSyncModeResponseDto> {}
