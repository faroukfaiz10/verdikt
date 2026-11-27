import { Query } from "@nestjs/cqrs";
import type { ListSharedFoldersResponseDto } from "@repo/core/modules/team/queries/list-shared-folders/list-shared-folders.response.dto";

export class ListSharedFoldersQuery extends Query<ListSharedFoldersResponseDto> {}
