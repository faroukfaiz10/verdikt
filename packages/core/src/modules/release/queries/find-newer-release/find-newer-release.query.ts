import { Query } from "@nestjs/cqrs";
import type { FindNewerReleaseResponseDto } from "@repo/core/modules/release/queries/find-newer-release/find-newer-release.response.dto";

export class FindNewerReleaseQuery extends Query<FindNewerReleaseResponseDto | null> {}
