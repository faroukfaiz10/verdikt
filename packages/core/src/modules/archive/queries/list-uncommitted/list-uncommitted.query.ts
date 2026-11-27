import { Query } from "@nestjs/cqrs";
import type { ListUncommittedResponseDto } from "@repo/core/modules/archive/queries/list-uncommitted/list-uncommitted.response.dto";

export interface ListUncommittedProps {
  taskId: string;
}

export class ListUncommittedQuery extends Query<ListUncommittedResponseDto> {
  public constructor(public readonly props: ListUncommittedProps) {
    super();
  }
}
