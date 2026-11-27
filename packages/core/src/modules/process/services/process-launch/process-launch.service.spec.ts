import type { TestingModule } from "@nestjs/testing";
import type { InMemoryProcessRegistryAdapter } from "@repo/core/modules/process/adapters/process-registry/in-memory-process-registry.adapter";
import type { FakeProcessAdapter } from "@repo/core/modules/process/adapters/process/fake-process.adapter";
import { ProcessCwdInvalidException } from "@repo/core/modules/process/adapters/process/process.port";
import type { FakeWatchdogAdapter } from "@repo/core/modules/process/adapters/watchdog/fake-watchdog.adapter";
import type { ProcessService } from "@repo/core/modules/process/process.service";
import { holdTableReads } from "@repo/core/test-utils/hold-table-reads";
import {
  bootProcessService,
  PROCESS_TEST_CWD as CWD,
} from "@repo/core/test-utils/process-testing";
import { afterEach, describe, expect, it, vi } from "vitest";

const INPUT = {
  owner: { kind: "worktree" as const, id: "task-1" },
  command: "agent",
  args: [],
  cwd: CWD,
};

const SESSION = { kind: "session" as const, id: "session-1" };

describe("ProcessLaunchService, run by ProcessService as it starts a process", () => {
  let module: TestingModule;
  let port: FakeProcessAdapter;
  let registry: InMemoryProcessRegistryAdapter;
  let watchdog: FakeWatchdogAdapter;
  let service: ProcessService;

  async function boot(): Promise<void> {
    ({ module, port, registry, watchdog, service } = await bootProcessService({
      saved: null,
      prepare: () => {},
      shellReads: null,
    }));
  }

  afterEach(async () => {
    await service.stopAll();
    await module.close();
  });

  describe("an intent", () => {
    it("is on record before the spawn, and gives way to the process once it runs", async () => {
      await boot();
      const spawn = port.spawn.bind(port);
      let atSpawn: unknown = null;
      vi.spyOn(port, "spawn").mockImplementation((input) => {
        atSpawn = registry.state?.intents;
        return spawn(input);
      });

      const { id } = await service.start({ ...INPUT, owner: SESSION });

      expect(atSpawn).toEqual([{ id, owner: SESSION, cwd: CWD }]);
      expect(registry.state?.intents).toEqual([]);
      expect(registry.state?.processes.map((entry) => entry.id)).toEqual([id]);
    });

    it("is on record before a dialogue's spawn too", async () => {
      await boot();
      const spawnDialogue = port.spawnDialogue.bind(port);
      let atSpawn: unknown = null;
      vi.spyOn(port, "spawnDialogue").mockImplementation((input) => {
        atSpawn = registry.state?.intents;
        return spawnDialogue(input);
      });

      const { id } = await service.openDialogue({
        ...INPUT,
        owner: SESSION,
        timeoutMs: 1000,
        onOutput: () => {},
      });

      expect(atSpawn).toEqual([{ id, owner: SESSION, cwd: CWD }]);
      expect(registry.state?.intents).toEqual([]);
    });

    it("is withdrawn when the spawn fails", async () => {
      await boot();
      vi.spyOn(port, "spawn").mockRejectedValue(new Error("spawn failed"));

      await expect(service.start(INPUT)).rejects.toThrow("spawn failed");

      expect(registry.state?.intents).toEqual([]);
      expect(registry.state?.processes).toEqual([]);
      expect(service.isOwnerLive(INPUT.owner)).toBe(false);
    });

    it("is withdrawn once the process whose start time cannot be read is killed", async () => {
      await boot();
      vi.spyOn(port, "readTable").mockRejectedValue(new Error("no table"));
      const write = registry.write.bind(registry);
      const killedAtWithdrawal: boolean[] = [];
      vi.spyOn(registry, "write").mockImplementation((written) => {
        if (written.intents.length === 0) {
          killedAtWithdrawal.push(
            port.signals.some((sent) => sent.signal === "SIGKILL"),
          );
        }
        write(written);
      });

      await expect(service.start(INPUT)).rejects.toThrow("cannot be read");

      expect(killedAtWithdrawal).toEqual([true]);
      expect(registry.state?.intents).toEqual([]);
      expect(service.isOwnerLive(INPUT.owner)).toBe(false);
    });

    it("stays on record when the process whose start time cannot be read cannot be killed", async () => {
      await boot();
      vi.spyOn(port, "readTable").mockRejectedValue(new Error("no table"));
      vi.spyOn(port, "signal").mockReturnValue("denied");

      await expect(service.start(INPUT)).rejects.toThrow("cannot be read");

      expect(registry.state?.intents).toEqual([
        expect.objectContaining({ owner: INPUT.owner, cwd: CWD }),
      ]);
      expect(service.isOwnerLive(INPUT.owner)).toBe(true);
    });

    it("refuses to spawn when it cannot be written, and leaves nothing behind", async () => {
      await boot();
      const write = vi.spyOn(registry, "write").mockImplementation(() => {
        throw new Error("disk full");
      });

      await expect(service.start(INPUT)).rejects.toThrow(
        "the process registry cannot be written",
      );

      expect(port.spawned).toEqual([]);
      expect(service.isOwnerLive(INPUT.owner)).toBe(false);
      write.mockRestore();
      const { id } = await service.start(INPUT);
      expect(registry.state?.intents).toEqual([]);
      expect(registry.state?.processes.map((entry) => entry.id)).toEqual([id]);
    });

    it.each([
      ["a relative cwd", "work/tree"],
      ["an empty cwd", ""],
      ["a cwd that does not exist", "/gone"],
      ["a cwd that is a file", "/work/file"],
    ])(
      "refuses %s, without writing or spawning anything",
      async (_title, cwd) => {
        await boot();
        port.notDirectories.add("/gone");
        port.notDirectories.add("/work/file");
        const starters = [
          service.start({ ...INPUT, cwd }),
          service.startThrough({ owner: INPUT.owner, cwd }, (env) =>
            port.spawn({ command: "agent", args: [], cwd, env }),
          ),
          service.readOutput({ ...INPUT, cwd, timeoutMs: 1000 }),
          service.run({
            ...INPUT,
            cwd,
            env: {},
            timeoutMs: 1000,
            maxBytes: 10,
          }),
          service.openDialogue({
            ...INPUT,
            cwd,
            timeoutMs: 1000,
            onOutput: () => {},
          }),
        ];

        for (const starting of starters) {
          await expect(starting).rejects.toBeInstanceOf(
            ProcessCwdInvalidException,
          );
        }
        expect(port.spawned).toEqual([]);
        expect(registry.state).toBeNull();
        expect(watchdog.starts).toBe(0);
      },
    );
  });

  describe("a release", () => {
    it("refuses a process whose owner is not open-in", async () => {
      await boot();
      const { id } = await service.start(INPUT);

      expect(() => {
        service.release(id);
      }).toThrow("only an open-in process can be released");
      expect(service.isOwnerLive(INPUT.owner)).toBe(true);
    });

    it("cancels the timeout of the process it hands back", async () => {
      await boot();
      const { id, pid } = await service.start({
        ...INPUT,
        owner: { kind: "open-in", id: "zed" },
        afterExit: "keep",
        timeoutMs: 5,
      });

      service.release(id);
      await new Promise((resolve) => {
        setTimeout(resolve, 30);
      });

      expect(port.signals).toEqual([]);
      expect(port.rows.map((row) => row.pid)).toContain(pid);
    });
  });

  describe("a release, through ProcessService", () => {
    const OPEN_IN = {
      ...INPUT,
      owner: { kind: "open-in" as const, id: "zed" },
      afterExit: "keep" as const,
    };

    it("hands an open-in tree back: off the record, out of the watchdog, and never signalled again", async () => {
      await boot();
      const witness = await service.start({ ...INPUT, owner: SESSION });
      const { id, pid } = await service.start(OPEN_IN);
      port.addRow({ pid: 7000, ppid: pid, pgid: pid });

      expect(service.release(id)).toBe(true);

      expect(registry.state?.processes.map((entry) => entry.id)).toEqual([
        witness.id,
      ]);
      expect(watchdog.lastTrees?.map((tree) => tree.root.pid)).toEqual([
        witness.pid,
      ]);

      await service.stopAll();

      const signalled = port.signals.map(({ target }) =>
        "pid" in target ? target.pid : target.pgid,
      );
      expect(signalled).not.toContain(pid);
      expect(signalled).not.toContain(7000);
      expect(port.rows.map((row) => row.pid)).toEqual(
        expect.arrayContaining([pid, 7000]),
      );
      expect(port.rows.map((row) => row.pid)).not.toContain(witness.pid);
    });

    it("signals nothing when the root exits later, even when asked to reap after its exit", async () => {
      await boot();
      const { id, pid, exited } = await service.start({
        ...OPEN_IN,
        afterExit: "reap",
      });
      port.addRow({ pid: 7000, ppid: 1, pgid: pid });

      service.release(id);
      port.exit(pid, { code: 0, signal: null, error: null });
      await exited;
      await new Promise((resolve) => {
        setTimeout(resolve, 20);
      });

      expect(port.signals).toEqual([]);
      expect(port.rows.map((row) => row.pid)).toContain(7000);
      expect(registry.state?.processes).toEqual([]);
    });

    it("ignores an id it never knew", async () => {
      await boot();

      expect(service.release("gone")).toBe(false);
    });

    it("changes nothing on a tree already being reaped: the reap goes on and the tree stays on record", async () => {
      await boot();
      const { id, pid } = await service.start(OPEN_IN);
      port.stubborn.add(pid);
      const reaped = service.reap(id, 20);

      expect(service.release(id)).toBe(false);
      expect(registry.state?.processes.map((entry) => entry.id)).toEqual([id]);

      await expect(reaped).resolves.toBe("killed");
      expect(port.rows.map((row) => row.pid)).not.toContain(pid);
    });

    it("refuses any owner but open-in, whose tree stays reaped on stop", async () => {
      await boot();
      const { id, pid } = await service.start({ ...INPUT, owner: SESSION });

      expect(() => {
        service.release(id);
      }).toThrow("only an open-in process can be released");
      expect(registry.state?.processes.map((entry) => entry.id)).toEqual([id]);

      await service.stopAll();

      expect(port.rows.map((row) => row.pid)).not.toContain(pid);
    });
  });

  describe("isOwnerLive", () => {
    it("says whether a process of the owner is on record, from its intent to its reap", async () => {
      await boot();
      const spawn = port.spawn.bind(port);
      let atSpawn: boolean | null = null;
      vi.spyOn(port, "spawn").mockImplementation((input) => {
        atSpawn = service.isOwnerLive(SESSION);
        return spawn(input);
      });
      expect(service.isOwnerLive(SESSION)).toBe(false);

      const { id } = await service.start({ ...INPUT, owner: SESSION });

      expect(atSpawn).toBe(true);
      expect(service.isOwnerLive(SESSION)).toBe(true);
      expect(service.isOwnerLive({ kind: "session", id: "session-2" })).toBe(
        false,
      );
      expect(service.isOwnerLive({ kind: "worktree", id: SESSION.id })).toBe(
        false,
      );
      await service.reap(id);
      expect(service.isOwnerLive(SESSION)).toBe(false);
    });

    it("never lapses between the intent and the process, in memory or in the registry", async () => {
      await boot();
      const table = holdTableReads(port);
      table.hold = 1;
      const write = registry.write.bind(registry);
      const onRecord: boolean[] = [];
      vi.spyOn(registry, "write").mockImplementation((written) => {
        onRecord.push(
          [...written.intents, ...written.processes].some(
            (entry) => entry.owner.id === SESSION.id,
          ),
        );
        write(written);
      });
      const progress = { settled: false };
      const starting = service
        .start({ ...INPUT, owner: SESSION })
        .finally(() => {
          progress.settled = true;
        });
      await table.whenHeld(1);

      expect(service.isOwnerLive(SESSION)).toBe(true);
      table.release();
      const live: boolean[] = [];
      while (!progress.settled) {
        live.push(service.isOwnerLive(SESSION));
        await Promise.resolve();
      }
      await starting;

      expect(live).not.toContain(false);
      expect(onRecord.length).toBeGreaterThan(0);
      expect(onRecord).not.toContain(false);
    });
  });
});
