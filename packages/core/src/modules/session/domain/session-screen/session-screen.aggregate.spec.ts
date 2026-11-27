import { SessionScreenAggregate } from "@repo/core/modules/session/domain/session-screen/session-screen.aggregate";
import { describe, expect, it } from "vitest";

const AT = new Date("2026-11-26T10:00:00.000Z");

describe("SessionScreenAggregate", () => {
  it("keeps the last screen of a session under the session's id, with its task", () => {
    const kept = SessionScreenAggregate.keep({
      sessionId: "0190a3c2-7b1e-7c00-9000-000000000001",
      taskId: "0190a3c2-7b1e-7c00-8000-000000000001",
      screen: "$ claude\nDone.",
      at: AT,
    });

    expect({
      id: kept.id,
      sessionId: kept.sessionId,
      taskId: kept.taskId,
      screen: kept.screen,
      createdAt: kept.createdAt,
      updatedAt: kept.updatedAt,
    }).toEqual({
      id: "0190a3c2-7b1e-7c00-9000-000000000001",
      sessionId: "0190a3c2-7b1e-7c00-9000-000000000001",
      taskId: "0190a3c2-7b1e-7c00-8000-000000000001",
      screen: "$ claude\nDone.",
      createdAt: AT,
      updatedAt: AT,
    });
  });
});
