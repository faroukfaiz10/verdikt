import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ArchiveService } from "@repo/core/modules/archive/archive.service";
import { GetWorktreePresenceQuery } from "@repo/core/modules/archive/queries/get-worktree-presence/get-worktree-presence.query";
import type { WorktreePresenceResponseDto } from "@repo/core/modules/archive/queries/get-worktree-presence/get-worktree-presence.response.dto";

@QueryHandler(GetWorktreePresenceQuery)
@Injectable()
export class GetWorktreePresenceQueryHandler implements IQueryHandler<GetWorktreePresenceQuery> {
  public constructor(private readonly archives: ArchiveService) {}

  public execute({
    props,
  }: GetWorktreePresenceQuery): Promise<WorktreePresenceResponseDto> {
    return this.archives.worktreePresence(props.taskId);
  }
}
