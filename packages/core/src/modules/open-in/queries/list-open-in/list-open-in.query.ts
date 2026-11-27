import { Query } from "@nestjs/cqrs";
import type { ListOpenInResponseDto } from "@repo/core/modules/open-in/queries/list-open-in/list-open-in.response.dto";

export class ListOpenInQuery extends Query<ListOpenInResponseDto> {}
