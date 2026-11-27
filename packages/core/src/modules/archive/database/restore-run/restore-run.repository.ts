import { Inject, Injectable } from "@nestjs/common";
import type { AggregateID } from "@repo/core/libs/ddd/entity.base";
import {
  ARCHIVE_DB,
  type ArchiveDb,
} from "@repo/core/modules/archive/database/archive.tables";
import type { RestoreRunRepositoryPort } from "@repo/core/modules/archive/database/restore-run/restore-run.repository.port";
import { RestoreRunAggregate } from "@repo/core/modules/archive/domain/restore-run/restore-run.aggregate";
import { RestoreRunMapper } from "@repo/core/modules/archive/mappers/restore-run.mapper";

@Injectable()
export class RestoreRunRepository implements RestoreRunRepositoryPort {
  readonly #mapper = new RestoreRunMapper();

  public constructor(@Inject(ARCHIVE_DB) private readonly db: ArchiveDb) {}

  public async findAll(): Promise<RestoreRunAggregate[]> {
    const rows = await this.db
      .selectFrom("restore_run")
      .selectAll()
      .orderBy("created_at")
      .orderBy("task_id")
      .execute();
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  public async getById(id: AggregateID): Promise<RestoreRunAggregate | null> {
    const row = await this.db
      .selectFrom("restore_run")
      .selectAll()
      .where("task_id", "=", id)
      .executeTakeFirst();
    return row === undefined ? null : this.#mapper.toDomain(row);
  }

  public async save(
    runs: RestoreRunAggregate | readonly RestoreRunAggregate[],
  ): Promise<void> {
    const rows = (runs instanceof RestoreRunAggregate ? [runs] : runs).map(
      (run) => this.#mapper.toPersistence(run),
    );
    if (rows.length === 0) {
      return;
    }
    await this.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("restore_run")
        .values(rows)
        .onConflict((conflict) =>
          conflict.column("task_id").doUpdateSet((update) => ({
            session_id: update.ref("excluded.session_id"),
            kind: update.ref("excluded.kind"),
            base: update.ref("excluded.base"),
            step: update.ref("excluded.step"),
            documents: update.ref("excluded.documents"),
            failure: update.ref("excluded.failure"),
            failure_detail: update.ref("excluded.failure_detail"),
            updated_at: update.ref("excluded.updated_at"),
          })),
        )
        .execute();
    });
  }

  public async delete(run: RestoreRunAggregate): Promise<boolean> {
    const result = await this.db
      .transaction()
      .execute(async (trx) =>
        trx
          .deleteFrom("restore_run")
          .where("task_id", "=", run.taskId)
          .executeTakeFirst(),
      );
    return result.numDeletedRows > 0n;
  }
}
