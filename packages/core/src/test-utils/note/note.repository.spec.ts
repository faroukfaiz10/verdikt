import { Module } from "@nestjs/common";
import type { TestingModule } from "@nestjs/testing";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  type DatabaseUnderTest,
  startDatabaseUnderTest,
} from "@repo/core/test-utils/database-under-test";
import { Note, type NoteProps } from "@repo/core/test-utils/note/note.entity";
import { NoteMapper } from "@repo/core/test-utils/note/note.mapper";
import { NoteRepository } from "@repo/core/test-utils/note/note.repository";
import {
  NOTE_REPOSITORY,
  type NoteRepositoryPort,
} from "@repo/core/test-utils/note/note.repository.port";
import {
  NOTE_BODY_LIMIT,
  NOTE_COLUMNS,
  NOTE_DB,
  type NoteDb,
  noteMigrations,
} from "@repo/core/test-utils/note/note.table";
import { VISIBILITY } from "@repo/db/synced-table/synced-table";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(NOTE_DB),
    { provide: NOTE_REPOSITORY, useClass: NoteRepository },
  ],
})
class NoteFixtureModule {}

const CREATED = new Date("2026-11-09T10:00:00.123Z");
const TOO_LONG = "x".repeat(NOTE_BODY_LIMIT + 1);
const mapper = new NoteMapper();

function note(id: string, props: Partial<NoteProps> = {}): Note {
  return new Note({
    id,
    props: {
      orgId: "org-1",
      owner: "user-1",
      visibility: VISIBILITY.ORGANIZATION,
      body: `body of ${id}`,
      pinned: false,
      labels: { colour: "amber", tags: ["draft"] },
      deletedAt: null,
      ...props,
    },
    createdAt: CREATED,
    updatedAt: CREATED,
  });
}

describe("NoteRepository", () => {
  let database: DatabaseUnderTest;
  let module: TestingModule;
  let notes: NoteRepositoryPort;
  let db: NoteDb;

  beforeAll(async () => {
    database = await startDatabaseUnderTest();
  });

  afterAll(async () => {
    await database?.stop();
  });

  beforeEach(async () => {
    await database.reset();
    ({ module } = await createCoreTestingModule({
      dialect: database.dialect(),
      migrations: noteMigrations(database.kind),
      columns: NOTE_COLUMNS,
      imports: [NoteFixtureModule],
    }));
    notes = module.get<symbol, NoteRepositoryPort>(NOTE_REPOSITORY);
    db = module.get<symbol, NoteDb>(NOTE_DB);
  });

  afterEach(async () => {
    await module.close();
  });

  it("gives back a saved note with its dates, flags and labels typed the same on every database", async () => {
    const saved = note("n1", {
      pinned: true,
      labels: { colour: "blue", tags: ["a", "b"] },
    });

    await notes.save(saved);
    const found = await notes.getById("n1");

    expect(found?.createdAt).toBeInstanceOf(Date);
    expect(found?.pinned).toBe(true);
    expect(found === null ? null : mapper.toPersistence(found)).toEqual(
      mapper.toPersistence(saved),
    );
  });

  it("writes a batch whole or not at all", async () => {
    await expect(
      notes.save([note("n1"), note("n2", { body: TOO_LONG })]),
    ).rejects.toThrow(/check constraint/i);

    await expect(notes.findAll()).resolves.toEqual([]);
  });

  it("updates a note saved again and keeps when it was created", async () => {
    const saved = note("n1");
    await notes.save(saved);

    const rewrittenAt = new Date("2026-11-09T10:05:00.456Z");
    saved.rewrite("second draft", rewrittenAt);
    await notes.save(saved);

    const found = await notes.getById("n1");
    expect(found?.body).toBe("second draft");
    expect(found?.createdAt).toEqual(CREATED);
    expect(found?.updatedAt).toEqual(rewrittenAt);
  });

  it("deletes a note by writing the deleted_at it was given, so the deletion syncs", async () => {
    const saved = note("n1");
    await notes.save(saved);
    const deletedAt = new Date("2026-11-09T11:00:00.789Z");
    saved.delete(deletedAt);

    await expect(notes.delete(saved)).resolves.toBe(true);

    await expect(notes.getById("n1")).resolves.toBeNull();
    const row = await db
      .selectFrom("note")
      .select(["deleted_at", "updated_at"])
      .where("id", "=", "n1")
      .executeTakeFirstOrThrow();
    expect(row.deleted_at).toEqual(deletedAt);
    expect(row.updated_at).toEqual(deletedAt);
    await expect(notes.delete(saved)).resolves.toBe(false);
  });

  it("refuses to delete a note that was not deleted first", async () => {
    const saved = note("n1");
    await notes.save(saved);

    await expect(notes.delete(saved)).rejects.toThrow(/must be deleted/);
    await expect(notes.getById("n1")).resolves.not.toBeNull();
  });

  it("supersedes a note in one transaction, so a failed replacement leaves the original alive", async () => {
    const previous = note("n1");
    await notes.save(previous);

    previous.delete(new Date("2026-11-09T11:00:00.789Z"));
    await expect(
      notes.supersede(previous, note("n2", { body: TOO_LONG })),
    ).rejects.toThrow(/check constraint/i);
    await expect(notes.getById("n1")).resolves.not.toBeNull();

    await notes.supersede(previous, note("n2"));
    const alive = await notes.findAll();
    expect(alive.map((found) => found.id)).toEqual(["n2"]);
  });
});
