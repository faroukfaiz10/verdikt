import { Query } from "@nestjs/cqrs";
import type { ListTrustedReposResponseDto } from "@repo/core/modules/script/queries/list-trusted-repos/list-trusted-repos.response.dto";

export class ListTrustedReposQuery extends Query<ListTrustedReposResponseDto> {}
