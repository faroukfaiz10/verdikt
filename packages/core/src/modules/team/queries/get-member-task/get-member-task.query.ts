import { Query } from "@nestjs/cqrs";
import type { GetMemberTaskResponseDto } from "@repo/core/modules/team/queries/get-member-task/get-member-task.response.dto";

export interface GetMemberTaskProps {
  taskId: string;
}

export class GetMemberTaskQuery extends Query<GetMemberTaskResponseDto | null> {
  public constructor(public readonly props: GetMemberTaskProps) {
    super();
  }
}
