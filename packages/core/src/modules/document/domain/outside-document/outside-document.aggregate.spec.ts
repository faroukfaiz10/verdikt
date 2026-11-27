import {
  OutsideDocumentAggregate,
  outsideDocumentIdOf,
} from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import { describe, expect, it } from "vitest";

const TASK_ID = "0190a3c2-7b1e-7c00-8000-000000000001";
const PATH = "docs/rate-limits.md";
const WRITTEN = new Date("2026-11-10T08:00:00.000Z");
const LATER = new Date("2026-11-10T09:00:00.000Z");

describe("OutsideDocumentAggregate", () => {
  it("is known by its task and its path", () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });

    expect(offer.id).toBe(`${TASK_ID}:${PATH}`);
    expect(outsideDocumentIdOf(TASK_ID, PATH)).toBe(offer.id);
    expect([offer.taskId, offer.path]).toEqual([TASK_ID, PATH]);
  });

  it("is offered when a session writes it, written then", () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });

    expect([offer.state, offer.writtenAt, offer.addedAt]).toEqual([
      "offered",
      WRITTEN,
      null,
    ]);
  });

  it("is added at once when the user adds it, never written by a session", () => {
    const added = OutsideDocumentAggregate.add({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });

    expect([added.state, added.writtenAt, added.addedAt]).toEqual([
      "added",
      null,
      WRITTEN,
    ]);
  });

  it("keeps its state when a session writes it again", () => {
    const added = OutsideDocumentAggregate.add({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });

    added.written(LATER);

    expect([added.state, added.writtenAt, added.updatedAt]).toEqual([
      "added",
      LATER,
      LATER,
    ]);
  });

  it("is added from an offer or after it was dismissed, and not added twice", () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });
    offer.dismiss(WRITTEN);

    offer.add(LATER);
    offer.add(new Date("2026-11-11T00:00:00.000Z"));

    expect([offer.state, offer.addedAt]).toEqual(["added", LATER]);
  });

  it("is dismissed only while it is offered", () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });
    const added = OutsideDocumentAggregate.add({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });

    offer.dismiss(LATER);
    added.dismiss(LATER);

    expect([offer.state, offer.updatedAt]).toEqual(["dismissed", LATER]);
    expect([added.state, added.updatedAt]).toEqual(["added", WRITTEN]);
  });

  it("goes back to an offer when its add is undone after a session wrote it", () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });
    offer.add(LATER);

    expect(offer.undoAdd(LATER)).toBe("offered");
    expect([offer.state, offer.addedAt]).toEqual(["offered", null]);
  });

  it("is forgotten when its add is undone and no session wrote it", () => {
    const added = OutsideDocumentAggregate.add({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });

    expect(added.undoAdd(LATER)).toBe("forgotten");
  });

  it("is unchanged by an undone add while it is not added", () => {
    const offer = OutsideDocumentAggregate.offer({
      taskId: TASK_ID,
      path: PATH,
      at: WRITTEN,
    });
    offer.dismiss(WRITTEN);

    expect(offer.undoAdd(LATER)).toBe("unchanged");
    expect([offer.state, offer.updatedAt]).toEqual(["dismissed", WRITTEN]);
  });
});
