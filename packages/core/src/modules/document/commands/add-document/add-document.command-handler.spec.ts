import { AddDocumentCommand } from "@repo/core/modules/document/commands/add-document/add-document.command";
import {
  OUTSIDE_DOCUMENT_REPOSITORY,
  type OutsideDocumentRepositoryPort,
} from "@repo/core/modules/document/database/outside-document/outside-document.repository.port";
import { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import {
  DocumentKindRefusedException,
  DocumentNotInTaskException,
} from "@repo/core/modules/document/domain/outside-document/outside-document.exceptions";
import {
  bootDocuments,
  type DocumentBed,
  documentTaskId,
} from "@repo/core/test-utils/document-testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const TASK_ID = documentTaskId(1);
const SLUG = "fix-the-login";
const WRITTEN = new Date("2026-11-10T08:00:00.000Z");

describe("AddDocumentCommandHandler", () => {
  let bed: DocumentBed;
  let rows: OutsideDocumentRepositoryPort;

  function add(path: string): Promise<void> {
    return bed.commands.execute(
      new AddDocumentCommand({ taskId: TASK_ID, path }),
    );
  }

  beforeEach(async () => {
    bed = await bootDocuments();
    rows = bed.module.get<symbol, OutsideDocumentRepositoryPort>(
      OUTSIDE_DOCUMENT_REPOSITORY,
    );
    await bed.createTask({ index: 1, title: "Fix the login" });
    bed.disk.writeFile({
      path: `${bed.worktreeOf(SLUG)}/docs/rate-limits.md`,
      content: "# Rate limits",
    });
  });

  afterEach(async () => {
    await bed.module.close();
  });

  it("adds a Markdown file of the worktree, by its normalised path", async () => {
    await add("./docs//rate-limits.md");

    const [row] = await rows.findByTask(TASK_ID);
    expect([row?.path, row?.state, row?.writtenAt]).toEqual([
      "docs/rate-limits.md",
      "added",
      null,
    ]);
  });

  it("adds a file a session wrote, or one the user dismissed, keeping when it was written", async () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: "docs/rate-limits.md",
      at: WRITTEN,
    });
    offer.dismiss(WRITTEN);
    await rows.save(offer);

    await add("docs/rate-limits.md");

    const [row] = await rows.findByTask(TASK_ID);
    expect([row?.state, row?.writtenAt]).toEqual(["added", WRITTEN]);
  });

  it("refuses a file that is neither Markdown nor HTML", async () => {
    bed.disk.writeFile({
      path: `${bed.worktreeOf(SLUG)}/src/app.ts`,
      content: "app",
    });

    await expect(add("src/app.ts")).rejects.toThrow(
      DocumentKindRefusedException,
    );
    await expect(rows.findByTask(TASK_ID)).resolves.toEqual([]);
  });

  it("refuses a file that is not in the task's worktree", async () => {
    bed.disk.writeFile({ path: "/fake/home/notes.md", content: "# Notes" });

    await expect(add("../../../notes.md")).rejects.toThrow(
      DocumentNotInTaskException,
    );
    await expect(add("docs/gone.md")).rejects.toThrow(
      DocumentNotInTaskException,
    );
    await expect(rows.findByTask(TASK_ID)).resolves.toEqual([]);
  });

  it("refuses an absolute path, even to a file of the worktree", async () => {
    await expect(
      add(`${bed.worktreeOf(SLUG)}/docs/rate-limits.md`),
    ).rejects.toThrow(DocumentNotInTaskException);
    await expect(rows.findByTask(TASK_ID)).resolves.toEqual([]);
  });

  it("keeps no row for a document the task folder already lists", async () => {
    await add(`.verdikt/tasks/${SLUG}/task.md`);

    await expect(rows.findByTask(TASK_ID)).resolves.toEqual([]);
  });
});
