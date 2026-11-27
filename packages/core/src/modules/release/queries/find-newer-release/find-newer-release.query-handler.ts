import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { FindNewerReleaseQuery } from "@repo/core/modules/release/queries/find-newer-release/find-newer-release.query";
import type { FindNewerReleaseResponseDto } from "@repo/core/modules/release/queries/find-newer-release/find-newer-release.response.dto";
import { ReleaseService } from "@repo/core/modules/release/release.service";

@QueryHandler(FindNewerReleaseQuery)
@Injectable()
export class FindNewerReleaseQueryHandler implements IQueryHandler<FindNewerReleaseQuery> {
  public constructor(private readonly releases: ReleaseService) {}

  public execute(
    _query: FindNewerReleaseQuery,
  ): Promise<FindNewerReleaseResponseDto | null> {
    return this.releases.newer();
  }
}
