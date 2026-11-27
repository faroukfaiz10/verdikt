import type { ProcessTree } from "@repo/core/libs/process/process-tree";
import { FakeProcessAdapter } from "@repo/core/modules/process/adapters/process/fake-process.adapter";
import { DEFAULT_PROCESS_TIMINGS } from "@repo/core/modules/process/services/process-launch/process-launch.config";
import {
  ProcessReaperService,
  type ReapOptions,
} from "@repo/core/modules/process/services/process-reaper/process-reaper.service";
import { describe, expect, it } from "vitest";

const TIMES = { graceMs: 20, killWaitMs: 20, pollMs: 2 };
const HANGING_UP: ReapOptions = { ...TIMES, hangupMs: 20 };
const NOT_HANGING_UP: ReapOptions = { ...TIMES, hangupMs: null };

function started(): { port: FakeProcessAdapter; tree: ProcessTree } {
  const port = new FakeProcessAdapter();
  const row = port.addRow({ pid: 7000, ppid: 1, pgid: 7000 });
  const child = port.addRow({ pid: 7001, ppid: 7000, pgid: 7000 });
  return {
    port,
    tree: {
      root: { pid: row.pid, startedAtSeconds: row.startedAtSeconds },
      members: [{ pid: child.pid, startedAtSeconds: child.startedAtSeconds }],
    },
  };
}

function signalsOf(port: FakeProcessAdapter): string[] {
  return port.signals.map(
    ({ target, signal }) =>
      `${signal} ${"pid" in target ? `pid ${String(target.pid)}` : `group ${String(target.pgid)}`}`,
  );
}

describe("ProcessReaperService", () => {
  it("hangs up the whole tree first, and stops there when the tree obeys", async () => {
    const { port, tree } = started();

    const { outcome } = await new ProcessReaperService(
      port,
      DEFAULT_PROCESS_TIMINGS,
    ).reap(tree, HANGING_UP);

    expect(outcome).toBe("killed");
    expect(signalsOf(port)).toEqual(["SIGHUP group 7000"]);
  });

  it("stops politely, then kills, a tree that ignores the hang-up", async () => {
    const { port, tree } = started();
    port.stubborn.add(7000);
    port.stubborn.add(7001);

    const { outcome } = await new ProcessReaperService(
      port,
      DEFAULT_PROCESS_TIMINGS,
    ).reap(tree, HANGING_UP);

    expect(outcome).toBe("killed");
    expect(signalsOf(port)).toEqual([
      "SIGHUP group 7000",
      "SIGTERM group 7000",
      "SIGKILL group 7000",
    ]);
  });

  it("reaches a child that left for a group of its own at each step, by its pid until it is a member", async () => {
    const { port, tree } = started();
    port.remove(7001);
    port.addRow({ pid: 7001, ppid: 7000, pgid: 7001 });
    port.stubborn.add(7000);
    port.stubborn.add(7001);

    await new ProcessReaperService(port, DEFAULT_PROCESS_TIMINGS).reap(
      { root: tree.root, members: [] },
      HANGING_UP,
    );

    expect(signalsOf(port)).toEqual([
      "SIGHUP group 7000",
      "SIGHUP pid 7001",
      "SIGTERM group 7000",
      "SIGTERM group 7001",
      "SIGKILL group 7000",
      "SIGKILL group 7001",
    ]);
  });

  it("starts with the polite stop when it is not asked to hang up", async () => {
    const { port, tree } = started();
    port.stubborn.add(7000);
    port.stubborn.add(7001);

    await new ProcessReaperService(port, DEFAULT_PROCESS_TIMINGS).reap(
      tree,
      NOT_HANGING_UP,
    );

    expect(signalsOf(port)).toEqual([
      "SIGTERM group 7000",
      "SIGKILL group 7000",
    ]);
  });

  it("signals nothing of a pid whose start time changed", async () => {
    const { port, tree } = started();
    port.remove(7000);
    port.remove(7001);
    port.addRow({ pid: 7000, ppid: 1, startedAtSeconds: port.now + 100 });

    const { outcome } = await new ProcessReaperService(
      port,
      DEFAULT_PROCESS_TIMINGS,
    ).reap(tree, HANGING_UP);

    expect(outcome).toBe("dead");
    expect(port.signals).toEqual([]);
  });

  it("gives a reap the grace it is asked for, with the module's kill wait and poll", () => {
    const reaper = new ProcessReaperService(new FakeProcessAdapter(), {
      ...DEFAULT_PROCESS_TIMINGS,
      killWaitMs: 7,
      pollMs: 3,
    });

    expect(reaper.optionsOf(40)).toEqual({
      hangupMs: null,
      graceMs: 40,
      killWaitMs: 7,
      pollMs: 3,
    });
    expect(reaper.optionsOf(40, 15)).toMatchObject({ hangupMs: 15 });
  });
});
