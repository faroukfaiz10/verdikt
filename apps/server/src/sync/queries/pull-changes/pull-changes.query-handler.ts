import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { AccountsService } from "~/accounts/accounts.service";
import { SyncRepository } from "~/sync/database/sync.repository";
import { PullChangesQuery } from "~/sync/queries/pull-changes/pull-changes.query";
import type { PullChangesResponseDto } from "~/sync/queries/pull-changes/pull-changes.response.dto";

@QueryHandler(PullChangesQuery)
@Injectable()
export class PullChangesQueryHandler implements IQueryHandler<PullChangesQuery> {
  public constructor(
    private readonly sync: SyncRepository,
    private readonly accounts: AccountsService,
  ) {}

  public execute({ props }: PullChangesQuery): Promise<PullChangesResponseDto> {
    return this.sync.changesAfter({
      ...props,
      organizationId: this.accounts.organizationId(),
    });
  }
}
