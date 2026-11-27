import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { RestoreRunAggregate } from "@repo/core/modules/archive/domain/restore-run/restore-run.aggregate";
import {
  isRestoreFailureCause,
  isRestoreKind,
  isRestoreStep,
  type RestoreFailure,
} from "@repo/core/modules/archive/domain/restore-run/restore-run.types";
import type { RestoreRunResponseDto } from "@repo/core/modules/archive/queries/get-restore-run/get-restore-run.response.dto";
import type { RestoreRunTable } from "@repo/db/sqlite/tables/restore-run.table";
import type { Insertable, Selectable } from "kysely";

function failureOf(row: Selectable<RestoreRunTable>): RestoreFailure | null {
  if (row.failure === null) {
    return null;
  }
  return {
    cause: isRestoreFailureCause(row.failure) ? row.failure : "unknown",
    detail: row.failure_detail,
  };
}

export interface RestoreRunPlace {
  worktree: { path: string; shown: string; branch: string };
  folder: string;
  port: number | null;
}

export class RestoreRunMapper implements PersistenceMapper<
  RestoreRunAggregate,
  RestoreRunTable
> {
  public toDomain(row: Selectable<RestoreRunTable>): RestoreRunAggregate {
    return new RestoreRunAggregate({
      id: row.task_id,
      props: {
        sessionId: row.session_id,
        kind: isRestoreKind(row.kind) ? row.kind : "task",
        base: row.base,
        step: isRestoreStep(row.step) ? row.step : "worktree",
        documents: row.documents,
        failure: failureOf(row),
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(run: RestoreRunAggregate): Insertable<RestoreRunTable> {
    return {
      task_id: run.taskId,
      session_id: run.sessionId,
      kind: run.kind,
      base: run.base,
      step: run.step,
      documents: run.documents,
      failure: run.failure?.cause ?? null,
      failure_detail: run.failure?.detail ?? null,
      created_at: run.createdAt,
      updated_at: run.updatedAt,
    };
  }

  public toResponse(
    run: RestoreRunAggregate,
    place: RestoreRunPlace,
  ): RestoreRunResponseDto {
    return {
      kind: run.kind,
      step: run.step,
      failure: run.failure === null ? null : { ...run.failure },
      sessionId: run.sessionId,
      worktree: { ...place.worktree, base: run.base },
      documents: { count: run.documents, folder: place.folder },
      port: place.port,
    };
  }
}
