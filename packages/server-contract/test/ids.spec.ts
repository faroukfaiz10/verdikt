import { randomUUID, randomUUIDv7 } from "node:crypto";

import { describe, expect, it } from "vitest";

import { syncedIdSchema } from "../src/ids.js";

describe("syncedIdSchema", () => {
  it("accepts the id a device gives a synced row", () => {
    expect(syncedIdSchema.safeParse(randomUUIDv7()).success).toBe(true);
    expect(syncedIdSchema.safeParse(randomUUID()).success).toBe(true);
  });

  it("refuses an id that is not a UUID", () => {
    expect(syncedIdSchema.safeParse("task-1").success).toBe(false);
    expect(syncedIdSchema.safeParse("").success).toBe(false);
  });
});
