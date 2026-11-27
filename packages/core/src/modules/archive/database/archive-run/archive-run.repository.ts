import { Inject, Injectable } from "@nestjs/common";
import type { AggregateID } from "@repo/core/libs/ddd/entity.base";
import type { ArchiveRunRepositoryPort } from "@repo/core/modules/archive/database/archive-run/archive-run.repository.port";
import {
  ARCHIVE_DB,
  type ArchiveDb,
} from "@repo/core/modules/archive/database/archive.tables";
import { ArchiveRunAggregate } from "@repo/core/modules/archive/domain/archive-run/archive-run.aggregate";
import { ArchiveRunMapper } from "@repo/core/modules/archive/mappers/archive-run.mapper";

@Injectable()
export class ArchiveRunRepository implements ArchiveRunRepositoryPort {
  readonly #mapper = new ArchiveRunMapper();

  public constructor(@Inject(ARCHIVE_DB) private readonly db: ArchiveDb) {}

  public async findAll(): Promise<ArchiveRunAggregate[]> {
    const rows = await this.db
      .selectFrom("archive_run")
      .selectAll()
      .orderBy("created_at")
      .orderBy("task_id")
      .execute();
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  public async getById(id: AggregateID): Promise<ArchiveRunAggregate | null> {
    const row = await this.db
      .selectFrom("archive_run")
      .selectAll()
      .where("task_id", "=", id)
      .executeTakeFirst();
    return row === undefined ? null : this.#mapper.toDomain(row);
  }

  public async save(
    runs: ArchiveRunAggregate | readonly ArchiveRunAggregate[],
  ): Promise<void> {
    const rows = (runs instanceof ArchiveRunAggregate ? [runs] : runs).map(
      (run) => this.#mapper.toPersistence(run),
    );
    if (rows.length === 0) {
      return;
    }
    await this.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("archive_run")
        .values(rows)
        .onConflict((conflict) =>
          conflict.column("task_id").doUpdateSet((update) => ({
            step: update.ref("excluded.step"),
            failure: update.ref("excluded.failure"),
            updated_at: update.ref("excluded.updated_at"),
          })),
        )
        .execute();
    });
  }

  public async delete(run: ArchiveRunAggregate): Promise<boolean> {
    const result = await this.db
      .transaction()
      .execute(async (trx) =>
        trx
          .deleteFrom("archive_run")
          .where("task_id", "=", run.taskId)
          .executeTakeFirst(),
      );
    return result.numDeletedRows > 0n;
  }
}
