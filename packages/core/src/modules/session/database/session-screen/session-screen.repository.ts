import { Inject, Injectable } from "@nestjs/common";
import type { AggregateID } from "@repo/core/libs/ddd/entity.base";
import type { SessionScreenRepositoryPort } from "@repo/core/modules/session/database/session-screen/session-screen.repository.port";
import {
  SESSION_DB,
  type SessionDb,
} from "@repo/core/modules/session/database/session.tables";
import { SessionScreenAggregate } from "@repo/core/modules/session/domain/session-screen/session-screen.aggregate";
import { SessionScreenMapper } from "@repo/core/modules/session/mappers/session-screen.mapper";

@Injectable()
export class SessionScreenRepository implements SessionScreenRepositoryPort {
  readonly #mapper = new SessionScreenMapper();

  public constructor(@Inject(SESSION_DB) private readonly db: SessionDb) {}

  public async findAll(): Promise<SessionScreenAggregate[]> {
    const rows = await this.db
      .selectFrom("session_screen")
      .selectAll()
      .orderBy("session_id", "asc")
      .execute();
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  public async getById(
    id: AggregateID,
  ): Promise<SessionScreenAggregate | null> {
    const row = await this.db
      .selectFrom("session_screen")
      .selectAll()
      .where("session_id", "=", id)
      .executeTakeFirst();
    return row === undefined ? null : this.#mapper.toDomain(row);
  }

  public async save(
    screens: SessionScreenAggregate | readonly SessionScreenAggregate[],
  ): Promise<void> {
    const rows = (
      screens instanceof SessionScreenAggregate ? [screens] : screens
    ).map((kept) => this.#mapper.toPersistence(kept));
    if (rows.length === 0) {
      return;
    }
    await this.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("session_screen")
        .values(rows)
        .onConflict((conflict) =>
          conflict.column("session_id").doUpdateSet((excluded) => ({
            task_id: excluded.ref("excluded.task_id"),
            screen: excluded.ref("excluded.screen"),
            updated_at: excluded.ref("excluded.updated_at"),
          })),
        )
        .execute();
    });
  }

  public async delete(kept: SessionScreenAggregate): Promise<boolean> {
    const result = await this.db
      .transaction()
      .execute(async (trx) =>
        trx
          .deleteFrom("session_screen")
          .where("session_id", "=", kept.id)
          .executeTakeFirst(),
      );
    return result.numDeletedRows > 0n;
  }

  public async deleteByTask(taskId: string): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await trx
        .deleteFrom("session_screen")
        .where("task_id", "=", taskId)
        .execute();
    });
  }
}
