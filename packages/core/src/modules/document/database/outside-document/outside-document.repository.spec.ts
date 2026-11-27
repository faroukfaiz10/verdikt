import { Module } from "@nestjs/common";
import type { TestingModule } from "@nestjs/testing";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import {
  DOCUMENT_DB,
  type DocumentDb,
} from "@repo/core/modules/document/database/document.tables";
import { OutsideDocumentRepository } from "@repo/core/modules/document/database/outside-document/outside-document.repository";
import {
  OUTSIDE_DOCUMENT_REPOSITORY,
  type OutsideDocumentRepositoryPort,
} from "@repo/core/modules/document/database/outside-document/outside-document.repository.port";
import { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  startDatabaseUnderTest,
  testDatabaseKind,
} from "@repo/core/test-utils/database-under-test";
import { sqliteMigrations } from "@repo/db/sqlite/sqlite.migrations";
import { sql } from "kysely";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(DOCUMENT_DB),
    {
      provide: OUTSIDE_DOCUMENT_REPOSITORY,
      useClass: OutsideDocumentRepository,
    },
  ],
})
class OutsideDocumentFixtureModule {}

const TASK_ID = "0190a3c2-7b1e-7c00-8000-000000000001";
const OTHER_TASK_ID = "0190a3c2-7b1e-7c00-8000-000000000002";
const WRITTEN = new Date("2026-11-14T10:00:00.123Z");
const ADDED = new Date("2026-11-14T11:30:00.456Z");

describe.runIf(testDatabaseKind() === "sqlite")(
  "OutsideDocumentRepository, on SQLite only: the outside_document table exists in the host's database alone",
  () => {
    let module: TestingModule;
    let documents: OutsideDocumentRepositoryPort;
    let db: DocumentDb;

    beforeEach(async () => {
      const database = await startDatabaseUnderTest("sqlite");
      ({ module } = await createCoreTestingModule({
        dialect: database.dialect(),
        migrations: sqliteMigrations,
        imports: [OutsideDocumentFixtureModule],
      }));
      documents = module.get<symbol, OutsideDocumentRepositoryPort>(
        OUTSIDE_DOCUMENT_REPOSITORY,
      );
      db = module.get<symbol, DocumentDb>(DOCUMENT_DB);
    });

    afterEach(async () => {
      await module.close();
    });

    it("gives back a saved offer with its state and dates", async () => {
      const offer = OutsideDocumentAggregate.offer({
        taskId: TASK_ID,
        path: "docs/rate-limits.md",
        at: WRITTEN,
      });
      await documents.save(offer);

      const found = await documents.getById(offer.id);

      expect([
        found?.taskId,
        found?.path,
        found?.state,
        found?.writtenAt,
        found?.addedAt,
        found?.createdAt,
      ]).toEqual([
        TASK_ID,
        "docs/rate-limits.md",
        "offered",
        WRITTEN,
        null,
        WRITTEN,
      ]);
    });

    it("updates an outside document saved again and keeps when it was first seen", async () => {
      const offer = OutsideDocumentAggregate.offer({
        taskId: TASK_ID,
        path: "docs/rate-limits.md",
        at: WRITTEN,
      });
      await documents.save(offer);
      offer.add(ADDED);
      await documents.save(offer);

      const found = await documents.getById(offer.id);

      expect([
        found?.state,
        found?.addedAt,
        found?.createdAt,
        found?.updatedAt,
      ]).toEqual(["added", ADDED, WRITTEN, ADDED]);
      await expect(documents.findAll()).resolves.toHaveLength(1);
    });

    it("keeps when a session wrote a file over an add that knew of no write", async () => {
      const path = "docs/rate-limits.md";
      const added = OutsideDocumentAggregate.add({
        taskId: TASK_ID,
        path,
        at: ADDED,
      });
      await documents.save(
        OutsideDocumentAggregate.offer({ taskId: TASK_ID, path, at: WRITTEN }),
      );

      await documents.save(added);

      const found = await documents.getById(added.id);
      expect([found?.state, found?.writtenAt, found?.addedAt]).toEqual([
        "added",
        WRITTEN,
        ADDED,
      ]);
    });

    it("finds the outside documents of one task, by path", async () => {
      await documents.save([
        OutsideDocumentAggregate.offer({
          taskId: TASK_ID,
          path: "docs/b.md",
          at: WRITTEN,
        }),
        OutsideDocumentAggregate.add({
          taskId: TASK_ID,
          path: "docs/a.md",
          at: WRITTEN,
        }),
        OutsideDocumentAggregate.offer({
          taskId: OTHER_TASK_ID,
          path: "docs/c.md",
          at: WRITTEN,
        }),
      ]);

      const found = await documents.findByTask(TASK_ID);

      expect(found.map((document) => document.path)).toEqual([
        "docs/a.md",
        "docs/b.md",
      ]);
    });

    it("deletes an outside document, and says when there was none", async () => {
      const added = OutsideDocumentAggregate.add({
        taskId: TASK_ID,
        path: "docs/a.md",
        at: WRITTEN,
      });
      await documents.save(added);

      await expect(documents.delete(added)).resolves.toBe(true);
      await expect(documents.delete(added)).resolves.toBe(false);
      await expect(documents.getById(added.id)).resolves.toBeNull();
    });

    it("keeps its rows in a STRICT table that refuses a state it does not know", async () => {
      const table = await sql<{
        strict: number;
      }>`select strict from pragma_table_list where name = 'outside_document'`.execute(
        db,
      );

      expect(table.rows).toEqual([{ strict: 1 }]);
      await expect(
        sql`insert into outside_document (id, task_id, path, state, created_at, updated_at) values ('x', 't', 'p', 'kept', 'now', 'now')`.execute(
          db,
        ),
      ).rejects.toThrow(/CHECK constraint failed/);
    });
  },
);
