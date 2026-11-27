import { AddDocumentCommand } from "@repo/core/modules/document/commands/add-document/add-document.command";
import { RemoveAddedDocumentCommand } from "@repo/core/modules/document/commands/remove-added-document/remove-added-document.command";
import {
  OUTSIDE_DOCUMENT_REPOSITORY,
  type OutsideDocumentRepositoryPort,
} from "@repo/core/modules/document/database/outside-document/outside-document.repository.port";
import { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import {
  bootDocuments,
  type DocumentBed,
  documentTaskId,
} from "@repo/core/test-utils/document-testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const TASK_ID = documentTaskId(1);
const SLUG = "fix-the-login";
const PATH = "docs/rate-limits.md";
const WRITTEN = new Date("2026-11-10T08:00:00.000Z");

describe("RemoveAddedDocumentCommandHandler", () => {
  let bed: DocumentBed;
  let rows: OutsideDocumentRepositoryPort;

  function removeAdded(path = PATH): Promise<void> {
    return bed.commands.execute(
      new RemoveAddedDocumentCommand({ taskId: TASK_ID, path }),
    );
  }

  beforeEach(async () => {
    bed = await bootDocuments();
    rows = bed.module.get<symbol, OutsideDocumentRepositoryPort>(
      OUTSIDE_DOCUMENT_REPOSITORY,
    );
    await bed.createTask({ index: 1, title: "Fix the login" });
    bed.disk.writeFile({
      path: `${bed.worktreeOf(SLUG)}/${PATH}`,
      content: "# Rate limits",
    });
  });

  afterEach(async () => {
    await bed.module.close();
  });

  it("forgets a file the user added that no session wrote", async () => {
    await bed.commands.execute(
      new AddDocumentCommand({ taskId: TASK_ID, path: PATH }),
    );

    await removeAdded();

    await expect(rows.findByTask(TASK_ID)).resolves.toEqual([]);
  });

  it("forgets a file added by a path written another way", async () => {
    await bed.commands.execute(
      new AddDocumentCommand({
        taskId: TASK_ID,
        path: "./docs//rate-limits.md",
      }),
    );

    await removeAdded("docs/./rate-limits.md");

    await expect(rows.findByTask(TASK_ID)).resolves.toEqual([]);
  });

  it("forgets an added file already gone from the disk", async () => {
    await bed.commands.execute(
      new AddDocumentCommand({ taskId: TASK_ID, path: PATH }),
    );
    bed.disk.files.delete(`${bed.worktreeOf(SLUG)}/${PATH}`);

    await removeAdded();

    await expect(rows.findByTask(TASK_ID)).resolves.toEqual([]);
  });

  it("leaves alone an added file named by an absolute path", async () => {
    await bed.commands.execute(
      new AddDocumentCommand({ taskId: TASK_ID, path: PATH }),
    );

    await removeAdded(`${bed.worktreeOf(SLUG)}/${PATH}`);

    const [row] = await rows.findByTask(TASK_ID);
    expect(row?.state).toBe("added");
  });

  it("offers again a file a session wrote", async () => {
    await rows.save(
      OutsideDocumentAggregate.offer({
        taskId: TASK_ID,
        path: PATH,
        at: WRITTEN,
      }),
    );
    await bed.commands.execute(
      new AddDocumentCommand({ taskId: TASK_ID, path: PATH }),
    );

    await removeAdded();

    const [row] = await rows.findByTask(TASK_ID);
    expect([row?.state, row?.addedAt, row?.writtenAt]).toEqual([
      "offered",
      null,
      WRITTEN,
    ]);
  });

  it("leaves alone a file that is not added", async () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });
    offer.dismiss(WRITTEN);
    await rows.save(offer);

    await removeAdded();

    const [row] = await rows.findByTask(TASK_ID);
    expect(row?.state).toBe("dismissed");
  });
});
