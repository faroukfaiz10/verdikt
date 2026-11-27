import { RestoreSessionCommand } from "@repo/core/modules/archive/commands/restore-session/restore-session.command";
import type { RestoredSessionResponseDto } from "@repo/core/modules/archive/commands/restore-session/restore-session.response.dto";
import { SessionTaskArchivedException } from "@repo/core/modules/session/domain/session/session.exceptions";
import { SessionService } from "@repo/core/modules/session/session.service";
import {
  type ArchiveBed,
  bootArchives,
} from "@repo/core/test-utils/archive-run-testing";
import { scriptTaskId } from "@repo/core/test-utils/script-testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const TASK = scriptTaskId(1);
const SESSION = "0190a3c2-7b1e-7c00-9000-0000000000a1";
const TEARDOWN_MS = 200;

describe("RestoreSessionCommandHandler", () => {
  let bed: ArchiveBed;
  let sessions: SessionService;

  beforeEach(async () => {
    bed = await bootArchives({ teardownMs: TEARDOWN_MS });
    sessions = bed.module.get(SessionService);
    await bed.createTask({ index: 1, title: "Fix the login" });
    await sessions.create({
      id: SESSION,
      taskId: TASK,
      prompt: "Write the tests",
      model: "opus",
      effort: "high",
      permissionMode: "own",
      fastMode: false,
    });
    await sessions.archive(SESSION);
  });

  afterEach(async () => {
    await bed.module.close();
  });

  function restore(): Promise<RestoredSessionResponseDto> {
    return bed.commands.execute(
      new RestoreSessionCommand({ taskId: TASK, sessionId: SESSION }),
    );
  }

  async function sessionIdsOfTask(): Promise<string[]> {
    return ((await sessions.forTasks([TASK])).get(TASK) ?? []).map(
      ({ id }) => id,
    );
  }

  it("puts the session back under its task, off", async () => {
    await expect(restore()).resolves.toMatchObject({
      id: SESSION,
      title: "Write the tests",
      state: "off",
    });

    await expect(sessionIdsOfTask()).resolves.toContain(SESSION);
    await expect(sessions.archived()).resolves.toEqual([]);
  });

  it("refuses a session whose task is archived, and keeps it archived", async () => {
    await bed.archive(1);

    await expect(restore()).rejects.toBeInstanceOf(
      SessionTaskArchivedException,
    );

    await expect(sessions.archived()).resolves.toMatchObject([
      { id: SESSION, taskId: TASK },
    ]);
  });

  it("waits for an archive of its task in progress, then refuses", async () => {
    const archiving = bed.archive(1);
    const restoring = restore();

    await expect(restoring).rejects.toBeInstanceOf(
      SessionTaskArchivedException,
    );
    await archiving;
    await expect(sessionIdsOfTask()).resolves.not.toContain(SESSION);
  });
});
