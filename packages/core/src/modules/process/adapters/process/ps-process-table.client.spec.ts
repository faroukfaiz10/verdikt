import {
  parsePsTable,
  PsProcessTableClient,
} from "@repo/core/modules/process/adapters/process/ps-process-table.client";
import { describe, expect, it } from "vitest";

describe("PsProcessTableClient", () => {
  it("lists this process with its parent and a start time in the past", async () => {
    const rows = await new PsProcessTableClient().read();

    const self = rows.find((row) => row.pid === process.pid);

    expect(self?.ppid).toBe(process.ppid);
    expect(self?.isZombie).toBe(false);
    expect(self?.startedAtSeconds).toBeLessThanOrEqual(Date.now() / 1000);
    expect(self?.startedAtSeconds).toBeGreaterThan(Date.now() / 1000 - 3600);
  });
});

describe("parsePsTable", () => {
  it("reads rows and marks zombies", () => {
    expect(
      parsePsTable(
        [
          "  123     1   123 Ss   Thu Nov  5 10:00:00 2026",
          "  124   123   123 Z    Thu Nov  5 10:00:01 2026",
          "garbage",
        ].join("\n"),
      ),
    ).toEqual([
      {
        pid: 123,
        ppid: 1,
        pgid: 123,
        startedAtSeconds: Date.UTC(2026, 10, 5, 10, 0, 0) / 1000,
        isZombie: false,
      },
      {
        pid: 124,
        ppid: 123,
        pgid: 123,
        startedAtSeconds: Date.UTC(2026, 10, 5, 10, 0, 1) / 1000,
        isZombie: true,
      },
    ]);
  });
});
