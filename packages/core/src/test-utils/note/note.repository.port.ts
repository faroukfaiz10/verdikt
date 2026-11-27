import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { Note } from "@repo/core/test-utils/note/note.entity";

export const NOTE_REPOSITORY = Symbol("NOTE_REPOSITORY");

export interface NoteRepositoryPort extends RepositoryPort<Note> {
  supersede(previous: Note, next: Note): Promise<void>;
}
