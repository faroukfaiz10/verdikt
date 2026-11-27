import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ListTrustedReposQuery } from "@repo/core/modules/script/queries/list-trusted-repos/list-trusted-repos.query";
import type { ListTrustedReposResponseDto } from "@repo/core/modules/script/queries/list-trusted-repos/list-trusted-repos.response.dto";
import { ScriptTrustService } from "@repo/core/modules/script/services/script-trust/script-trust.service";

@QueryHandler(ListTrustedReposQuery)
@Injectable()
export class ListTrustedReposQueryHandler implements IQueryHandler<ListTrustedReposQuery> {
  public constructor(private readonly trust: ScriptTrustService) {}

  public execute(
    _query: ListTrustedReposQuery,
  ): Promise<ListTrustedReposResponseDto> {
    return this.trust.trusted();
  }
}
