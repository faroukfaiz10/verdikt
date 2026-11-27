import { SessionEventAggregate } from "@repo/core/modules/session/domain/session-event/session-event.aggregate";
import { describe, expect, it } from "vitest";

const AT = new Date("2026-11-16T10:00:00.000Z");

describe("SessionEventAggregate", () => {
  it("records what a session reported, received at an instant", () => {
    const event = SessionEventAggregate.record({
      id: "0190a3c2-7b1e-7c00-a000-000000000001",
      sessionId: "0190a3c2-7b1e-7c00-9000-000000000001",
      conversationId: null,
      n: 0,
      event: "ProcessExit",
      status: "failed",
      payload: { code: 1, signal: null, error: null },
      payloadBytes: 37,
      at: AT,
    });

    expect({
      sessionId: event.sessionId,
      conversationId: event.conversationId,
      n: event.n,
      event: event.event,
      status: event.status,
      payload: event.payload,
      payloadBytes: event.payloadBytes,
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
    }).toEqual({
      sessionId: "0190a3c2-7b1e-7c00-9000-000000000001",
      conversationId: null,
      n: 0,
      event: "ProcessExit",
      status: "failed",
      payload: { code: 1, signal: null, error: null },
      payloadBytes: 37,
      createdAt: AT,
      updatedAt: AT,
    });
  });
});
