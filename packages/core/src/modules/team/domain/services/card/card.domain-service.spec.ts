import { CardDomainService } from "@repo/core/modules/team/domain/services/card/card.domain-service";
import { describe, expect, it } from "vitest";

const CREATED = new Date("2026-11-01T09:00:00.000Z");
const FIRST = new Date("2026-11-02T09:00:00.000Z");
const LATER = new Date("2026-11-03T09:00:00.000Z");

describe("CardDomainService", () => {
  const cards = new CardDomainService();

  it("counts the documents and the open threads, and dates the card by its latest document", () => {
    expect(
      cards.card({
        taskId: "task",
        memberId: "grace",
        title: "Their task",
        createdAt: CREATED,
        documentsUpdatedAt: [FIRST, LATER, FIRST],
        openThreads: [2, 1],
      }),
    ).toEqual({
      taskId: "task",
      memberId: "grace",
      title: "Their task",
      documents: 3,
      openComments: 3,
      changedAt: LATER,
    });
  });

  it("dates a task with no document by its creation", () => {
    expect(
      cards.card({
        taskId: "task",
        memberId: "grace",
        title: "Their task",
        createdAt: CREATED,
        documentsUpdatedAt: [],
        openThreads: [],
      }),
    ).toMatchObject({ documents: 0, openComments: 0, changedAt: CREATED });
  });
});
