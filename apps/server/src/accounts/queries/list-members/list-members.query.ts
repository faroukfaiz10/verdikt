import { Query } from "@nestjs/cqrs";

import type { ListMembersResponseDto } from "~/accounts/queries/list-members/list-members.response.dto";

export class ListMembersQuery extends Query<ListMembersResponseDto> {}
