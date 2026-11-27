import { Query } from "@nestjs/cqrs";
import type { ListReposResponseDto } from "@repo/core/modules/repo/queries/list-repos/list-repos.response.dto";

export class ListReposQuery extends Query<ListReposResponseDto> {}
