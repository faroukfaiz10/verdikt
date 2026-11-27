import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import {
  ArchiveRunAggregate,
  isArchiveStep,
} from "@repo/core/modules/archive/domain/archive-run/archive-run.aggregate";
import type { ArchiveRunTable } from "@repo/db/sqlite/tables/archive-run.table";
import type { Insertable, Selectable } from "kysely";

export class ArchiveRunMapper implements PersistenceMapper<
  ArchiveRunAggregate,
  ArchiveRunTable
> {
  public toDomain(row: Selectable<ArchiveRunTable>): ArchiveRunAggregate {
    return new ArchiveRunAggregate({
      id: row.task_id,
      props: {
        repoRoot: row.repo_root,
        step: isArchiveStep(row.step) ? row.step : "teardown",
        failure: row.failure,
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(run: ArchiveRunAggregate): Insertable<ArchiveRunTable> {
    return {
      task_id: run.taskId,
      repo_root: run.repoRoot,
      step: run.step,
      failure: run.failure,
      created_at: run.createdAt,
      updated_at: run.updatedAt,
    };
  }
}
