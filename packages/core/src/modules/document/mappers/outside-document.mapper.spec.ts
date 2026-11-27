import { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import { OutsideDocumentMapper } from "@repo/core/modules/document/mappers/outside-document.mapper";
import { describe, expect, it } from "vitest";

const TASK_ID = "0190a3c2-7b1e-7c00-8000-000000000001";
const WRITTEN = new Date("2026-11-10T08:00:00.000Z");
const ADDED = new Date("2026-11-10T09:00:00.000Z");
const mapper = new OutsideDocumentMapper();

describe("OutsideDocumentMapper", () => {
  it("writes an outside document as its task, path, state and dates", () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: "docs/rate-limits.md",
      at: WRITTEN,
    });
    offer.add(ADDED);

    expect(mapper.toPersistence(offer)).toEqual({
      id: `${TASK_ID}:docs/rate-limits.md`,
      task_id: TASK_ID,
      path: "docs/rate-limits.md",
      state: "added",
      written_at: WRITTEN,
      added_at: ADDED,
      created_at: WRITTEN,
      updated_at: ADDED,
    });
  });

  it("reads a row back into the outside document it holds", () => {
    const document = mapper.toDomain({
      id: `${TASK_ID}:docs/rate-limits.md`,
      task_id: TASK_ID,
      path: "docs/rate-limits.md",
      state: "dismissed",
      written_at: WRITTEN,
      added_at: null,
      created_at: WRITTEN,
      updated_at: ADDED,
    });

    expect([
      document.id,
      document.taskId,
      document.path,
      document.state,
      document.writtenAt,
      document.addedAt,
      document.createdAt,
      document.updatedAt,
    ]).toEqual([
      `${TASK_ID}:docs/rate-limits.md`,
      TASK_ID,
      "docs/rate-limits.md",
      "dismissed",
      WRITTEN,
      null,
      WRITTEN,
      ADDED,
    ]);
  });
});
