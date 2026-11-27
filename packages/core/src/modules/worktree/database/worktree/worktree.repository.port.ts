import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { WorktreeAggregate } from "@repo/core/modules/worktree/domain/worktree/worktree.aggregate";

export const WORKTREE_REPOSITORY = Symbol("WORKTREE_REPOSITORY");

export interface WorktreeRepositoryPort extends RepositoryPort<WorktreeAggregate> {
  findCreating(): Promise<WorktreeAggregate[]>;
}
