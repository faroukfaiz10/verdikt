import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { RepoAggregate } from "@repo/core/modules/repo/domain/repo/repo.aggregate";

export const REPO_REPOSITORY = Symbol("REPO_REPOSITORY");

export interface RepoRepositoryPort extends RepositoryPort<RepoAggregate> {
  findByRoot(root: string): Promise<RepoAggregate | null>;
}
