import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import type { OutsideDocumentTable } from "@repo/db/sqlite/tables/outside-document.table";
import type { Insertable, Selectable } from "kysely";

export class OutsideDocumentMapper implements PersistenceMapper<
  OutsideDocumentAggregate,
  OutsideDocumentTable
> {
  public toDomain(
    row: Selectable<OutsideDocumentTable>,
  ): OutsideDocumentAggregate {
    return new OutsideDocumentAggregate({
      id: row.id,
      props: {
        taskId: row.task_id,
        path: row.path,
        state: row.state,
        writtenAt: row.written_at,
        addedAt: row.added_at,
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(
    document: OutsideDocumentAggregate,
  ): Insertable<OutsideDocumentTable> {
    return {
      id: document.id,
      task_id: document.taskId,
      path: document.path,
      state: document.state,
      written_at: document.writtenAt,
      added_at: document.addedAt,
      created_at: document.createdAt,
      updated_at: document.updatedAt,
    };
  }
}
