import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { MemberResponseMapper } from "~/accounts/dto/member.response.dto";
import { MembersService } from "~/accounts/members.service";
import { ListMembersQuery } from "~/accounts/queries/list-members/list-members.query";
import type { ListMembersResponseDto } from "~/accounts/queries/list-members/list-members.response.dto";

@QueryHandler(ListMembersQuery)
@Injectable()
export class ListMembersQueryHandler implements IQueryHandler<ListMembersQuery> {
  readonly #members = new MemberResponseMapper();

  public constructor(private readonly members: MembersService) {}

  public async execute(): Promise<ListMembersResponseDto> {
    const listed = await this.members.list();
    return {
      members: listed.map(({ member, deviceCount }) => ({
        ...this.#members.toResponse(member),
        joinedAt: member.joinedAt,
        deviceCount,
      })),
    };
  }
}
