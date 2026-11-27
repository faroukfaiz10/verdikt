import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { AccountsService } from "~/accounts/accounts.service";
import { MemberResponseMapper } from "~/accounts/dto/member.response.dto";
import { GetAccountQuery } from "~/accounts/queries/get-account/get-account.query";
import type { GetAccountResponseDto } from "~/accounts/queries/get-account/get-account.response.dto";

@QueryHandler(GetAccountQuery)
@Injectable()
export class GetAccountQueryHandler implements IQueryHandler<GetAccountQuery> {
  readonly #members = new MemberResponseMapper();

  public constructor(private readonly accounts: AccountsService) {}

  public async execute({
    props,
  }: GetAccountQuery): Promise<GetAccountResponseDto> {
    const account = await this.accounts.account(props);
    return { ...account, member: this.#members.toResponse(account.member) };
  }
}
