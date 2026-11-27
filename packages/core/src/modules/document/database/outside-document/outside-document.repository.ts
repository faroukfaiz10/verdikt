import { Inject, Injectable } from "@nestjs/common";
import type { AggregateID } from "@repo/core/libs/ddd/entity.base";
import {
  DOCUMENT_DB,
  type DocumentDb,
} from "@repo/core/modules/document/database/document.tables";
import type { OutsideDocumentRepositoryPort } from "@repo/core/modules/document/database/outside-document/outside-document.repository.port";
import { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import { OutsideDocumentMapper } from "@repo/core/modules/document/mappers/outside-document.mapper";

@Injectable()
export class OutsideDocumentRepository implements OutsideDocumentRepositoryPort {
  readonly #mapper = new OutsideDocumentMapper();

  public constructor(@Inject(DOCUMENT_DB) private readonly db: DocumentDb) {}

  public async findAll(): Promise<OutsideDocumentAggregate[]> {
    const rows = await this.db
      .selectFrom("outside_document")
      .selectAll()
      .orderBy("id")
      .execute();
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  public async findByTask(taskId: string): Promise<OutsideDocumentAggregate[]> {
    const rows = await this.db
      .selectFrom("outside_document")
      .selectAll()
      .where("task_id", "=", taskId)
      .orderBy("path")
      .execute();
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  public async getById(
    id: AggregateID,
  ): Promise<OutsideDocumentAggregate | null> {
    const row = await this.db
      .selectFrom("outside_document")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();
    return row === undefined ? null : this.#mapper.toDomain(row);
  }

  public async save(
    documents: OutsideDocumentAggregate | readonly OutsideDocumentAggregate[],
  ): Promise<void> {
    const rows = (
      documents instanceof OutsideDocumentAggregate ? [documents] : documents
    ).map((document) => this.#mapper.toPersistence(document));
    if (rows.length === 0) {
      return;
    }
    await this.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("outside_document")
        .values(rows)
        .onConflict((conflict) =>
          conflict.column("id").doUpdateSet((update) => ({
            state: update.ref("excluded.state"),
            written_at: update.fn.coalesce(
              update.ref("excluded.written_at"),
              update.ref("outside_document.written_at"),
            ),
            added_at: update.ref("excluded.added_at"),
            updated_at: update.ref("excluded.updated_at"),
          })),
        )
        .execute();
    });
  }

  public async delete(document: OutsideDocumentAggregate): Promise<boolean> {
    const result = await this.db
      .transaction()
      .execute(async (trx) =>
        trx
          .deleteFrom("outside_document")
          .where("id", "=", document.id)
          .executeTakeFirst(),
      );
    return result.numDeletedRows > 0n;
  }
}
