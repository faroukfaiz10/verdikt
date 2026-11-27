import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import {
  SESSION_REPOSITORY,
  type SessionRepositoryPort,
} from "@repo/core/modules/session/database/session/session.repository.port";
import { SessionWriteService } from "@repo/core/modules/session/services/session-write/session-write.service";
import { SessionService } from "@repo/core/modules/session/session.service";
import {
  bootTaskCreation,
  type TaskCreationBed,
} from "@repo/core/test-utils/task-creation-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TASK = "0190a3c2-7b1e-7c00-8000-000000000001";
const SESSION = "0190a3c2-7b1e-7c00-9000-000000000001";
const OTHER_TASK = "0190a3c2-7b1e-7c00-8000-000000000002";
const UNKNOWN = "0190a3c2-7b1e-7c00-9000-0000000000ff";

describe("SessionWriteService", () => {
  let bed: TaskCreationBed;
  let writer: SessionWriteService;
  let repository: SessionRepositoryPort;

  beforeEach(async () => {
    bed = await bootTaskCreation();
    writer = bed.module.get(SessionWriteService);
    repository = bed.module.get<symbol, SessionRepositoryPort>(
      SESSION_REPOSITORY,
    );
    await bed.module.get(SessionService).create({
      id: SESSION,
      taskId: TASK,
      prompt: "Fix the login",
      model: "opus",
      effort: "high",
      permissionMode: "own",
      fastMode: false,
    });
  });

  afterEach(async () => {
    await bed.module.close();
  });

  it("runs the work of one session one at a time, in the order it came", async () => {
    const order: string[] = [];
    const held = Promise.withResolvers<void>();

    const first = writer.run(SESSION, async () => {
      await held.promise;
      order.push("first");
    });
    const second = writer.run(SESSION, () => {
      order.push("second");
      return Promise.resolve();
    });
    held.resolve();
    await Promise.all([first, second]);

    expect(order).toEqual(["first", "second"]);
  });

  it("saves a change, and saves nothing when nothing changed", async () => {
    const save = vi.spyOn(repository, "save");

    await writer.change(SESSION, (session, at) => session.mark("idle", at));
    expect(save).not.toHaveBeenCalled();

    await writer.change(SESSION, (session, at) => session.mark("unread", at));
    expect(save).toHaveBeenCalledTimes(1);
    await expect(repository.getById(SESSION)).resolves.toHaveProperty(
      "status",
      "unread",
    );
  });

  it("writes only inside the work of the queue that handed it the session", async () => {
    const kept = await writer.run(SESSION, (queued) => Promise.resolve(queued));

    await expect(
      writer.write(kept, (session, at) => session.mark("unread", at)),
    ).rejects.toThrow("a session is written only inside its queue");
    await expect(
      writer.write({ sessionId: SESSION }, (session, at) =>
        session.mark("unread", at),
      ),
    ).rejects.toThrow("a session is written only inside its queue");
  });

  it("refuses a session it does not have", async () => {
    await expect(
      writer.change("0190a3c2-7b1e-7c00-9000-00000000000f", () => true),
    ).rejects.toBeInstanceOf(ArgumentInvalidException);
  });

  describe("restore", () => {
    it("puts an archived session back under its task, still off", async () => {
      const before = await repository.getById(SESSION);
      await bed.module.get(SessionService).archive(SESSION);
      bed.clock.advance(60_000);

      await writer.restore({ taskId: TASK, sessionId: SESSION });

      await expect(repository.getById(SESSION)).resolves.toMatchObject({
        archivedAt: null,
        state: "off",
        updatedAt: bed.clock.now(),
        lastActiveAt: before?.lastActiveAt,
      });
    });

    it("returns a session that is not archived as it is, and writes nothing", async () => {
      const save = vi.spyOn(repository, "save");

      await expect(
        writer.restore({ taskId: TASK, sessionId: SESSION }),
      ).resolves.toMatchObject({ id: SESSION, archivedAt: null });

      expect(save).not.toHaveBeenCalled();
    });

    it("refuses a session it does not have", async () => {
      await expect(
        writer.restore({ taskId: TASK, sessionId: UNKNOWN }),
      ).rejects.toBeInstanceOf(ArgumentInvalidException);
    });

    it("refuses to put a session under another task, and keeps it archived", async () => {
      await bed.module.get(SessionService).archive(SESSION);

      await expect(
        writer.restore({ taskId: OTHER_TASK, sessionId: SESSION }),
      ).rejects.toBeInstanceOf(ArgumentInvalidException);

      const kept = await repository.getById(SESSION);
      expect(kept?.archivedAt).not.toBeNull();
    });
  });
});
