import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { RestoreRunAggregate } from "@repo/core/modules/archive/domain/restore-run/restore-run.aggregate";

export const RESTORE_RUN_REPOSITORY = Symbol("RESTORE_RUN_REPOSITORY");

export interface RestoreRunRepositoryPort extends RepositoryPort<RestoreRunAggregate> {}
