import { MessageChannel } from "node:worker_threads";

import {
  bootProcessService,
  PROCESS_TEST_CWD as CWD,
  type ProcessTestBed,
} from "@repo/core/test-utils/process-testing";
import { afterEach, describe, expect, it } from "vitest";

describe("PtyService", () => {
  let bed: ProcessTestBed;
  let port: ProcessTestBed["port"];
  let registry: ProcessTestBed["registry"];
  let watchdog: ProcessTestBed["watchdog"];
  let ptys: ProcessTestBed["ptys"];
  let ptyService: ProcessTestBed["ptyService"];

  async function boot(ptyProcess = false): Promise<void> {
    bed = await bootProcessService({
      saved: null,
      prepare: () => {},
      shellReads: null,
      ptyProcess,
    });
    ({ port, registry, watchdog, ptys, ptyService } = bed);
  }

  afterEach(async () => {
    await bed.service.stopAll();
    await bed.module.close();
  });

  describe("start", () => {
    const PTY_INPUT = {
      owner: { kind: "terminal" as const, id: "terminal-1" },
      terminalId: "terminal-1",
      command: "claude",
      args: [],
      cwd: CWD,
      size: { cols: 80, rows: 24 },
      onPortClosed: () => {},
    };

    function startPty(env: Record<string, string> = {}) {
      const { port2 } = new MessageChannel();
      return ptyService.start({ ...PTY_INPUT, env, terminalPort: port2 });
    }

    it("records the pty under its terminal, and tells the watchdog", async () => {
      await boot();

      const started = await startPty();

      expect(started.pid).toBe(ptys.spawned[0]?.pid);
      expect(watchdog.lastTrees?.map((tree) => tree.root.pid)).toEqual([
        started.pid,
      ]);
      expect(registry.state?.processes).toMatchObject([
        { id: started.id, owner: PTY_INPUT.owner, cwd: CWD },
      ]);
    });

    it("gives the program a marked agent environment made for a terminal", async () => {
      await boot();

      const started = await startPty({ NO_COLOR: "1" });

      const env = ptys.spawned[0]?.input.env;
      expect(env).toMatchObject({
        VERDIKT_PROCESS_ID: started.id,
        TERM: "xterm-256color",
        COLORTERM: "truecolor",
      });
      expect(env).not.toHaveProperty("NO_COLOR");
    });

    it("reaps the pty once its program exits", async () => {
      await boot();
      const started = await startPty();

      ptys.spawned[0]?.exit({ code: 0, signal: null, error: null });

      await expect(started.exited).resolves.toMatchObject({ code: 0 });
      expect(registry.state?.processes).toEqual([]);
    });

    it("reaps the ptys of a pty process that a new one replaces", async () => {
      await boot(true);
      bed.startPtyProcess();
      const started = await startPty();

      const replacement = bed.startPtyProcess();

      await expect(started.exited).resolves.toMatchObject({
        code: null,
        signal: null,
      });
      expect(registry.state?.processes).toEqual([]);
      replacement.stop();
    });

    it("reaps the group and records nothing when the start time cannot be read", async () => {
      await boot();
      port.tableFailure = "no table";

      await expect(startPty()).rejects.toThrow("cannot be read");

      expect(port.signals).toEqual([
        { target: { pgid: ptys.spawned[0]?.pid }, signal: "SIGKILL" },
      ]);
      expect(registry.state?.processes ?? []).toEqual([]);
      port.tableFailure = null;
    });
  });

  describe("stop", () => {
    it("reaps the program, then lets go of its pty", async () => {
      await boot();
      const { port2 } = new MessageChannel();
      const started = await ptyService.start({
        owner: { kind: "terminal", id: "terminal-1" },
        terminalId: "terminal-1",
        command: "claude",
        args: [],
        cwd: CWD,
        size: { cols: 80, rows: 24 },
        onPortClosed: () => {},
        terminalPort: port2,
      });

      await expect(ptyService.stop(started)).resolves.toBe("dead");

      expect(registry.state?.processes).toEqual([]);
      expect(ptys.spawned[0]?.disposed).toBe(true);
    });
  });

  describe("connectPtyProcess", () => {
    it("closes the channel when ptys run in the host", async () => {
      await boot();
      const { port1, port2 } = new MessageChannel();
      const closed = new Promise<void>((resolve) => {
        port2.once("close", () => {
          resolve();
        });
      });

      ptyService.connectPtyProcess(port1);

      await expect(closed).resolves.toBeUndefined();
    });
  });
});
