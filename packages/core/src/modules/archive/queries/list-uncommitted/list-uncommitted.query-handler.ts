import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ListUncommittedQuery } from "@repo/core/modules/archive/queries/list-uncommitted/list-uncommitted.query";
import type { ListUncommittedResponseDto } from "@repo/core/modules/archive/queries/list-uncommitted/list-uncommitted.response.dto";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";

@QueryHandler(ListUncommittedQuery)
@Injectable()
export class ListUncommittedQueryHandler implements IQueryHandler<ListUncommittedQuery> {
  public constructor(private readonly worktrees: WorktreeService) {}

  public async execute({
    props,
  }: ListUncommittedQuery): Promise<ListUncommittedResponseDto> {
    const uncommitted = await this.worktrees.uncommittedOf(props.taskId);
    if (uncommitted === null) {
      return { uncommitted: { kind: "none" } };
    }
    if (uncommitted.kind === "listed") {
      return { uncommitted };
    }
    return { uncommitted: { kind: "unknown" } };
  }
}
