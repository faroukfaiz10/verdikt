import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { SessionScreenAggregate } from "@repo/core/modules/session/domain/session-screen/session-screen.aggregate";
import type { SessionScreenTable } from "@repo/db/sqlite/tables/session-screen.table";
import type { Insertable, Selectable } from "kysely";

export class SessionScreenMapper implements PersistenceMapper<
  SessionScreenAggregate,
  SessionScreenTable
> {
  public toDomain(row: Selectable<SessionScreenTable>): SessionScreenAggregate {
    return new SessionScreenAggregate({
      id: row.session_id,
      props: { taskId: row.task_id, screen: row.screen },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(
    kept: SessionScreenAggregate,
  ): Insertable<SessionScreenTable> {
    return {
      session_id: kept.sessionId,
      task_id: kept.taskId,
      screen: kept.screen,
      created_at: kept.createdAt,
      updated_at: kept.updatedAt,
    };
  }
}
