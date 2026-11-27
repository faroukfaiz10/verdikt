import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { Note } from "@repo/core/test-utils/note/note.entity";
import type { NoteTable } from "@repo/core/test-utils/note/note.table";
import type { Insertable, Selectable } from "kysely";

export class NoteMapper implements PersistenceMapper<Note, NoteTable> {
  public toDomain(row: Selectable<NoteTable>): Note {
    return new Note({
      id: row.id,
      props: {
        orgId: row.org_id,
        owner: row.owner,
        visibility: row.visibility,
        body: row.body,
        pinned: row.pinned,
        labels: row.labels,
        deletedAt: row.deleted_at,
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(note: Note): Insertable<NoteTable> {
    return {
      id: note.id,
      org_id: note.orgId,
      owner: note.owner,
      visibility: note.visibility,
      created_at: note.createdAt,
      updated_at: note.updatedAt,
      deleted_at: note.deletedAt,
      body: note.body,
      pinned: note.pinned,
      labels: note.labels,
    };
  }
}
