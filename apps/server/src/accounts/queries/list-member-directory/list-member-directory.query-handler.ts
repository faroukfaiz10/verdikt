import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { MembersService } from "~/accounts/members.service";
import { ListMemberDirectoryQuery } from "~/accounts/queries/list-member-directory/list-member-directory.query";
import type { ListMemberDirectoryResponseDto } from "~/accounts/queries/list-member-directory/list-member-directory.response.dto";

@QueryHandler(ListMemberDirectoryQuery)
@Injectable()
export class ListMemberDirectoryQueryHandler implements IQueryHandler<ListMemberDirectoryQuery> {
  public constructor(private readonly members: MembersService) {}

  public async execute(): Promise<ListMemberDirectoryResponseDto> {
    const members = await this.members.directory();
    return {
      members: members.map((member) => ({ id: member.id, name: member.name })),
    };
  }
}
