import {
  OUTSIDE_DOCUMENT_REPOSITORY,
  type OutsideDocumentRepositoryPort,
} from "@repo/core/modules/document/database/outside-document/outside-document.repository.port";
import { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import { OutsideDocumentService } from "@repo/core/modules/document/services/outside-document/outside-document.service";
import {
  bootDocuments,
  type DocumentBed,
  documentTaskId,
} from "@repo/core/test-utils/document-testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const TASK_ID = documentTaskId(1);
const AT = new Date("2026-11-10T08:00:00.000Z");

describe("OutsideDocumentService", () => {
  let bed: DocumentBed;

  beforeEach(async () => {
    bed = await bootDocuments();
  });

  afterEach(async () => {
    await bed.module.close();
  });

  it("tells the added documents and the offers of one task apart, and leaves out the dismissed", async () => {
    const dismissed = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: "docs/c.md",
      at: AT,
    });
    dismissed.dismiss(AT);
    await bed.module
      .get<symbol, OutsideDocumentRepositoryPort>(OUTSIDE_DOCUMENT_REPOSITORY)
      .save([
        OutsideDocumentAggregate.add({
          taskId: TASK_ID,
          path: "docs/a.md",
          at: AT,
        }),
        OutsideDocumentAggregate.offer({
          taskId: TASK_ID,
          path: "docs/b.md",
          at: AT,
        }),
        dismissed,
        OutsideDocumentAggregate.offer({
          taskId: documentTaskId(2),
          path: "docs/d.md",
          at: AT,
        }),
      ]);

    const { added, offers } = await bed.module
      .get(OutsideDocumentService)
      .of(TASK_ID);

    expect(added.map((document) => document.path)).toEqual(["docs/a.md"]);
    expect(offers.map((offer) => offer.path)).toEqual(["docs/b.md"]);
  });
});
