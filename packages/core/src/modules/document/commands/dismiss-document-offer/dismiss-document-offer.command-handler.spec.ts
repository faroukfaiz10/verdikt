import { DismissDocumentOfferCommand } from "@repo/core/modules/document/commands/dismiss-document-offer/dismiss-document-offer.command";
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
const PATH = "docs/rate-limits.md";
const WRITTEN = new Date("2026-11-10T08:00:00.000Z");

describe("DismissDocumentOfferCommandHandler", () => {
  let bed: DocumentBed;
  let rows: OutsideDocumentRepositoryPort;

  function dismiss(path = PATH): Promise<void> {
    return bed.commands.execute(
      new DismissDocumentOfferCommand({ taskId: TASK_ID, path }),
    );
  }

  beforeEach(async () => {
    bed = await bootDocuments();
    rows = bed.module.get<symbol, OutsideDocumentRepositoryPort>(
      OUTSIDE_DOCUMENT_REPOSITORY,
    );
    await bed.createTask({ index: 1, title: "Fix the login" });
  });

  afterEach(async () => {
    await bed.module.close();
  });

  it("dismisses an offer, keeping when it was written", async () => {
    await rows.save(
      OutsideDocumentAggregate.offer({
        taskId: TASK_ID,
        path: PATH,
        at: WRITTEN,
      }),
    );

    await dismiss();

    const [row] = await rows.findByTask(TASK_ID);
    expect([row?.state, row?.writtenAt]).toEqual(["dismissed", WRITTEN]);
  });

  it("leaves an added file added", async () => {
    await rows.save(
      OutsideDocumentAggregate.add({
        taskId: TASK_ID,
        path: PATH,
        at: WRITTEN,
      }),
    );

    await dismiss();

    const [row] = await rows.findByTask(TASK_ID);
    expect(row?.state).toBe("added");
  });

  it("does nothing for a path with no offer", async () => {
    await dismiss("docs/other.md");

    await expect(rows.findByTask(TASK_ID)).resolves.toEqual([]);
  });
});
