import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { ArchiveRunAggregate } from "@repo/core/modules/archive/domain/archive-run/archive-run.aggregate";

export const ARCHIVE_RUN_REPOSITORY = Symbol("ARCHIVE_RUN_REPOSITORY");

export interface ArchiveRunRepositoryPort extends RepositoryPort<ArchiveRunAggregate> {}
