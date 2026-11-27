import {
  PUSH_BYTES_MAX,
  PUSH_MUTATIONS_MAX,
  SyncPushPageDomainService,
} from "@repo/core/modules/sync/domain/services/sync-push-page/sync-push-page.domain-service";
import { describe, expect, it } from "vitest";

const MIB = 1024 * 1024;

const CLIENT_ID = "0193f5a0-7c1e-7a00-8000-0000000000c1";

function rowOf(
  id: string,
  title = "Fix the login",
): { id: string; title: string } {
  return { id, title };
}

function sentBytes(rows: readonly { id: string; title: string }[]): number {
  return new TextEncoder().encode(
    JSON.stringify({
      clientId: CLIENT_ID,
      mutations: rows.map((args, index) => ({
        id: 7 + index,
        name: "task.save",
        args,
      })),
    }),
  ).byteLength;
}

describe("SyncPushPageDomainService", () => {
  const pages = new SyncPushPageDomainService();

  function pageOf(rows: readonly { id: string; title: string }[]) {
    return pages.pageOf({
      clientId: CLIENT_ID,
      firstId: 7,
      name: "task.save",
      rows,
    });
  }

  it("keeps at most 100 mutations in a push", () => {
    const rows = Array.from({ length: 150 }, (_row, index) =>
      rowOf(`task-${index}`),
    );

    expect(pageOf(rows)).toEqual({
      kept: rows.slice(0, PUSH_MUTATIONS_MAX),
      tooLarge: null,
    });
  });

  it("keeps the whole push, numbers and names included, within 4 MiB", () => {
    const rows = [
      rowOf("task-1", "x".repeat(2 * MIB)),
      rowOf("task-2", "y".repeat(2 * MIB - 100)),
    ];

    const { kept, tooLarge } = pageOf(rows);

    expect(kept).toEqual([rows[0]]);
    expect(tooLarge).toBeNull();
    expect(sentBytes(rows)).toBeGreaterThan(PUSH_BYTES_MAX);
    expect(sentBytes(kept)).toBeLessThanOrEqual(PUSH_BYTES_MAX);
  });

  it("names a row that alone makes a push over 4 MiB, and keeps nothing with it", () => {
    const rows = [rowOf("task-1", "x".repeat(4 * MIB)), rowOf("task-2")];

    expect(pageOf(rows)).toEqual({ kept: [], tooLarge: rows[0] });
  });

  it("keeps an empty page empty", () => {
    expect(pageOf([])).toEqual({ kept: [], tooLarge: null });
  });
});
