import { RestoreRunAggregate } from "@repo/core/modules/archive/domain/restore-run/restore-run.aggregate";
import type { RestoreStep } from "@repo/core/modules/archive/domain/restore-run/restore-run.types";
import { describe, expect, it } from "vitest";

const TASK = "0190a3c2-7b1e-7c00-8000-000000000001";
const AT = new Date("2026-11-23T09:00:00.000Z");
const LATER = new Date("2026-11-23T09:05:00.000Z");

function runAt(step: RestoreStep): RestoreRunAggregate {
  const run = RestoreRunAggregate.start({
    kind: "task",
    base: null,
    taskId: TASK,
    sessionId: null,
    at: AT,
  });
  run.advance(step, AT);
  return run;
}

describe("RestoreRunAggregate", () => {
  it("is live until it fails, and live again once it restarts", () => {
    const run = runAt("documents");
    expect(run.isLive()).toBe(true);

    run.fail({ cause: "timed-out", detail: null }, AT);
    expect(run.isLive()).toBe(false);

    run.restart({ sessionId: null, at: LATER, kind: "task", base: null });
    expect(run.isLive()).toBe(true);
    expect(run.step).toBe("worktree");
  });

  it.each<RestoreStep>(["worktree", "documents"])(
    "survives a restart at %s as failed and interrupted",
    (step) => {
      const run = runAt(step);

      expect(run.survivesRestart(LATER)).toBe(true);
      expect(run.failure).toEqual({ cause: "interrupted", detail: null });
      expect(run.step).toBe(step);
      expect(run.updatedAt).toEqual(LATER);
    },
  );

  it.each<RestoreStep>(["launch", "resume"])(
    "does not survive a restart at %s",
    (step) => {
      const run = runAt(step);

      expect(run.survivesRestart(LATER)).toBe(false);
      expect(run.failure).toBeNull();
    },
  );

  it("survives a restart as it was once it has failed", () => {
    const run = runAt("launch");
    run.fail({ cause: "unknown", detail: null }, AT);

    expect(run.survivesRestart(LATER)).toBe(true);
    expect(run.failure).toEqual({ cause: "unknown", detail: null });
    expect(run.updatedAt).toEqual(AT);
  });
});
