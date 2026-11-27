import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { AccountsService } from "~/accounts/accounts.service";
import { InspectLinkQuery } from "~/accounts/queries/inspect-link/inspect-link.query";
import type { InspectLinkResponseDto } from "~/accounts/queries/inspect-link/inspect-link.response.dto";

@QueryHandler(InspectLinkQuery)
@Injectable()
export class InspectLinkQueryHandler implements IQueryHandler<InspectLinkQuery> {
  public constructor(private readonly accounts: AccountsService) {}

  public execute({ token }: InspectLinkQuery): Promise<InspectLinkResponseDto> {
    return this.accounts.inspect(token);
  }
}
