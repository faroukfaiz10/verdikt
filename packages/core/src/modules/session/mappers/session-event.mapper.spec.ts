import { SessionEventMapper } from "@repo/core/modules/session/mappers/session-event.mapper";
import type { SessionEventTable } from "@repo/db/sqlite/tables/session-event.table";
import type { Selectable } from "kysely";
import { describe, expect, it } from "vitest";

const AT = new Date("2026-11-16T10:00:00.000Z");

const ROW: Selectable<SessionEventTable> = {
  id: "0190a3c2-7b1e-7c00-a000-000000000001",
  session_id: "0190a3c2-7b1e-7c00-9000-000000000001",
  conversation_id: "4b1f6c1e-2c4d-4e5f-8a9b-0c1d2e3f4a5b",
  n: 3,
  event: "PreToolUse",
  status: "working",
  payload_json: '{"v":1,"value":{"tool_name":"Bash","list":[1,null,"two"]}}',
  payload_bytes: 2048,
  created_at: AT,
  updated_at: AT,
};

describe("SessionEventMapper", () => {
  const mapper = new SessionEventMapper();

  it("reads a row back into the same row, its payload in a versioned envelope", () => {
    const event = mapper.toDomain(ROW);

    expect(event.payload).toEqual({
      tool_name: "Bash",
      list: [1, null, "two"],
    });
    expect(mapper.toPersistence(event)).toEqual(ROW);
  });

  it("refuses a payload without its version", () => {
    expect(() =>
      mapper.toDomain({ ...ROW, payload_json: '{"tool_name":"Bash"}' }),
    ).toThrow("Stored JSON has no readable version");
  });
});
