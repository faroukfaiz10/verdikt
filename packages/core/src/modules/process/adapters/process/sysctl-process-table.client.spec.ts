import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";

import type { ProcessRow } from "@repo/core/libs/process/process-tree";
import { PsProcessTableClient } from "@repo/core/modules/process/adapters/process/ps-process-table.client";
import { SysctlProcessTableClient } from "@repo/core/modules/process/adapters/process/sysctl-process-table.client";
import { describe, expect, it } from "vitest";

const MARKER = "VERDIKT_SPEC_MARKER";

async function loaded(): Promise<SysctlProcessTableClient> {
  const client = new SysctlProcessTableClient();
  await client.load();
  return client;
}

function startOfSelf(rows: ProcessRow[]): number | null {
  return (
    rows.find((entry) => entry.pid === process.pid)?.startedAtSeconds ?? null
  );
}

describe.runIf(process.platform === "darwin")(
  "SysctlProcessTableClient",
  () => {
    it("reads the same pid, parent and group as the system", async () => {
      const client = await loaded();
      const child = spawn(
        process.execPath,
        ["-e", "setTimeout(() => {}, 5000)"],
        {
          detached: true,
          stdio: "ignore",
        },
      );
      try {
        const row = client.read().find((entry) => entry.pid === child.pid);

        expect(row?.ppid).toBe(process.pid);
        expect(row?.pgid).toBe(child.pid);
        expect(row?.isZombie).toBe(false);
      } finally {
        child.kill("SIGKILL");
      }
    });

    it("gives the same start time as ps, because isSameProcess compares them strictly", async () => {
      const client = await loaded();
      const fromSysctl = startOfSelf(client.read());
      const fromPs = startOfSelf(await new PsProcessTableClient().read());

      expect(fromSysctl).not.toBeNull();
      expect(fromSysctl).toBe(fromPs);
    });

    it("reads the exact marker, the command and the cwd of a node child", async () => {
      const client = await loaded();
      const cwd = realpathSync(tmpdir());
      const child = spawn(
        process.execPath,
        ["-e", "setTimeout(() => {}, 5000)", "", `${MARKER}=in-argv`],
        {
          argv0: "node",
          cwd,
          stdio: "ignore",
          env: { [MARKER]: "from-env", [`${MARKER}_LONGER`]: "other" },
        },
      );
      try {
        if (child.pid === undefined) throw new Error("the child never started");
        await new Promise((resolve) => {
          setTimeout(resolve, 200);
        });

        const details = client.inspect(child.pid, MARKER);

        expect(details.marker).toBe("from-env");
        expect(details.command).toContain("in-argv");
        expect(details.cwd).toBe(cwd);
      } finally {
        child.kill("SIGKILL");
      }
    });

    it("finds no marker on a process that does not carry it", async () => {
      const client = await loaded();

      expect(client.inspect(process.pid, "VERDIKT_NOT_SET").marker).toBeNull();
    });

    it("returns nothing for a pid that does not exist", async () => {
      const client = await loaded();

      expect(client.inspect(999_999, MARKER)).toEqual({
        command: null,
        marker: null,
        cwd: null,
      });
    });
  },
);
