import { Inject, Injectable } from "@nestjs/common";
import type { AggregateID } from "@repo/core/libs/ddd/entity.base";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import { Note } from "@repo/core/test-utils/note/note.entity";
import { NoteMapper } from "@repo/core/test-utils/note/note.mapper";
import type { NoteRepositoryPort } from "@repo/core/test-utils/note/note.repository.port";
import { NOTE_DB, type NoteDb } from "@repo/core/test-utils/note/note.table";

function deletion(note: Note): { deleted_at: Date; updated_at: Date } {
  if (note.deletedAt === null) {
    throw new ArgumentInvalidException(
      `note ${note.id} must be deleted before its repository deletes it`,
    );
  }
  return { deleted_at: note.deletedAt, updated_at: note.updatedAt };
}

@Injectable()
export class NoteRepository implements NoteRepositoryPort {
  readonly #mapper = new NoteMapper();

  public constructor(@Inject(NOTE_DB) private readonly db: NoteDb) {}

  public async findAll(): Promise<Note[]> {
    const rows = await this.db
      .selectFrom("note")
      .selectAll()
      .where("deleted_at", "is", null)
      .orderBy("id")
      .execute();
    return rows.map((row) => this.#mapper.toDomain(row));
  }

  public async getById(id: AggregateID): Promise<Note | null> {
    const row = await this.db
      .selectFrom("note")
      .selectAll()
      .where("id", "=", id)
      .where("deleted_at", "is", null)
      .executeTakeFirst();
    return row === undefined ? null : this.#mapper.toDomain(row);
  }

  public async save(notes: Note | readonly Note[]): Promise<void> {
    const rows = (notes instanceof Note ? [notes] : notes).map((note) =>
      this.#mapper.toPersistence(note),
    );
    if (rows.length === 0) {
      return;
    }
    await this.db.transaction().execute(async (trx) => {
      await trx
        .insertInto("note")
        .values(rows)
        .onConflict((conflict) =>
          conflict.column("id").doUpdateSet((update) => ({
            owner: update.ref("excluded.owner"),
            visibility: update.ref("excluded.visibility"),
            updated_at: update.ref("excluded.updated_at"),
            deleted_at: update.ref("excluded.deleted_at"),
            body: update.ref("excluded.body"),
            pinned: update.ref("excluded.pinned"),
            labels: update.ref("excluded.labels"),
          })),
        )
        .execute();
    });
  }

  public async delete(note: Note): Promise<boolean> {
    const written = deletion(note);
    const result = await this.db
      .transaction()
      .execute(async (trx) =>
        trx
          .updateTable("note")
          .set(written)
          .where("id", "=", note.id)
          .where("deleted_at", "is", null)
          .executeTakeFirst(),
      );
    return result.numUpdatedRows > 0n;
  }

  public async supersede(previous: Note, next: Note): Promise<void> {
    const written = deletion(previous);
    const row = this.#mapper.toPersistence(next);
    await this.db.transaction().execute(async (trx) => {
      await trx
        .updateTable("note")
        .set(written)
        .where("id", "=", previous.id)
        .execute();
      await trx.insertInto("note").values(row).execute();
    });
  }
}
