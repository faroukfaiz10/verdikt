import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { DatabaseService } from "@repo/core/modules/database/database.service";

import { AccountsService } from "~/accounts/accounts.service";
import { GetLivenessQuery } from "~/health/queries/get-liveness/get-liveness.query";
import {
  type GetLivenessResponseDto,
  MIGRATIONS_STATE,
} from "~/health/queries/get-liveness/get-liveness.response.dto";

@QueryHandler(GetLivenessQuery)
@Injectable()
export class GetLivenessQueryHandler implements IQueryHandler<GetLivenessQuery> {
  public constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
  ) {}

  public async execute(
    _query: GetLivenessQuery,
  ): Promise<GetLivenessResponseDto> {
    return {
      status: "up",
      migrations: this.database.isMigrated()
        ? MIGRATIONS_STATE.UP
        : MIGRATIONS_STATE.PENDING,
      firstAdmin: await this.accounts.firstAdminState(),
    };
  }
}
