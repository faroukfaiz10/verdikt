import { Query } from "@nestjs/cqrs";

import type { ListMemberDirectoryResponseDto } from "~/accounts/queries/list-member-directory/list-member-directory.response.dto";

export class ListMemberDirectoryQuery extends Query<ListMemberDirectoryResponseDto> {}
