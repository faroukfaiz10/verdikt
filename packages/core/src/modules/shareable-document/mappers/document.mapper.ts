import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { DocumentAggregate } from "@repo/core/modules/shareable-document/domain/document/document.aggregate";
import { VISIBILITY } from "@repo/db/synced-table/synced-table";
import type { DocumentTable } from "@repo/db/synced/tables/document.table";
import type { Insertable, Selectable } from "kysely";

export class DocumentMapper implements PersistenceMapper<
  DocumentAggregate,
  DocumentTable
> {
  public toDomain(row: Selectable<DocumentTable>): DocumentAggregate {
    return new DocumentAggregate({
      id: row.id,
      props: {
        orgId: row.org_id,
        owner: row.owner,
        taskId: row.task_id,
        path: row.path,
        contentHash: row.content_hash,
        size: row.size,
        deletedAt: row.deleted_at,
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(document: DocumentAggregate): Insertable<DocumentTable> {
    return {
      id: document.id,
      org_id: document.orgId,
      owner: document.owner,
      visibility: VISIBILITY.ORGANIZATION,
      created_at: document.createdAt,
      updated_at: document.updatedAt,
      deleted_at: document.deletedAt,
      task_id: document.taskId,
      path: document.path,
      content_hash: document.contentHash,
      size: document.size,
    };
  }
}
