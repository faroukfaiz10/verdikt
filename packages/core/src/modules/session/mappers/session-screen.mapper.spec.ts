import { SessionScreenMapper } from "@repo/core/modules/session/mappers/session-screen.mapper";
import type { SessionScreenTable } from "@repo/db/sqlite/tables/session-screen.table";
import type { Selectable } from "kysely";
import { describe, expect, it } from "vitest";

const ROW: Selectable<SessionScreenTable> = {
  session_id: "0190a3c2-7b1e-7c00-9000-000000000001",
  task_id: "0190a3c2-7b1e-7c00-8000-000000000001",
  screen: "\u001b[1mDone.\u001b[0m\r\n$ ",
  created_at: new Date("2026-11-26T10:00:00.000Z"),
  updated_at: new Date("2026-11-26T11:00:00.000Z"),
};

describe("SessionScreenMapper", () => {
  it("reads a row back into the same row, the session's id as the screen's id", () => {
    const kept = new SessionScreenMapper().toDomain(ROW);

    expect(kept.id).toBe(ROW.session_id);
    expect(new SessionScreenMapper().toPersistence(kept)).toEqual(ROW);
  });
});
