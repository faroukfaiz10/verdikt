import { SyncWindowDomainService } from "@repo/core/modules/team/domain/services/sync-window/sync-window.domain-service";
import { describe, expect, it } from "vitest";

const NOW = new Date("2026-11-25T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

describe("SyncWindowDomainService", () => {
  const window = new SyncWindowDomainService();

  it("keeps a task that is not archived", () => {
    expect(window.place({ archivedAt: null, deleted: false }, NOW)).toBe(
      "kept",
    );
  });

  it("keeps a task archived less than 30 days ago", () => {
    expect(
      window.place(
        { archivedAt: new Date(NOW.getTime() - 30 * DAY + 1), deleted: false },
        NOW,
      ),
    ).toBe("kept");
  });

  it("puts a task archived exactly 30 days ago outside the window", () => {
    expect(
      window.place(
        { archivedAt: new Date(NOW.getTime() - 30 * DAY), deleted: false },
        NOW,
      ),
    ).toBe("outside");
  });

  it("puts a task archived long ago outside the window", () => {
    expect(
      window.place(
        { archivedAt: new Date("2025-01-01T00:00:00.000Z"), deleted: false },
        NOW,
      ),
    ).toBe("outside");
  });

  it("keeps a task restored after a long archive, as its archive date is gone", () => {
    expect(window.place({ archivedAt: null, deleted: false }, NOW)).toBe(
      "kept",
    );
  });

  it("drops a deleted task, whatever its archive date", () => {
    expect(window.place({ archivedAt: null, deleted: true }, NOW)).toBe("gone");
    expect(
      window.place(
        { archivedAt: new Date("2025-01-01T00:00:00.000Z"), deleted: true },
        NOW,
      ),
    ).toBe("gone");
  });

  it("names the oldest archive date still inside the window", () => {
    expect(window.edge(NOW)).toEqual(new Date(NOW.getTime() - 30 * DAY));
  });
});
