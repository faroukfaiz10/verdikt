import { Query } from "@nestjs/cqrs";
import type { WorktreePresenceResponseDto } from "@repo/core/modules/archive/queries/get-worktree-presence/get-worktree-presence.response.dto";

export interface GetWorktreePresenceProps {
  taskId: string;
}

export class GetWorktreePresenceQuery extends Query<WorktreePresenceResponseDto> {
  public constructor(public readonly props: GetWorktreePresenceProps) {
    super();
  }
}
