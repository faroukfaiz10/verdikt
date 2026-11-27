import { SESSION_SCREEN_REPOSITORY } from "@repo/core/modules/session/database/session-screen/session-screen.repository.port";
import {
  type NewSession,
  SessionService,
} from "@repo/core/modules/session/session.service";
import { archiveSession } from "@repo/core/test-utils/archive-testing";
import {
  bootTaskCreation,
  type TaskCreationBed,
} from "@repo/core/test-utils/task-creation-testing";
import { afterEach, describe, expect, it } from "vitest";

const TASK = "0190a3c2-7b1e-7c00-8000-000000000001";
const OTHER_TASK = "0190a3c2-7b1e-7c00-8000-000000000002";
const FIRST = "0190a3c2-7b1e-7c00-9000-000000000001";
const SECOND = "0190a3c2-7b1e-7c00-9000-000000000002";
const THIRD = "0190a3c2-7b1e-7c00-9000-000000000003";
const UNKNOWN = "0190a3c2-7b1e-7c00-9000-0000000000ff";
const MAX_CHARS = 256 * 1024;

function newSession(input: Partial<NewSession> = {}): NewSession {
  return {
    id: FIRST,
    taskId: TASK,
    prompt: "Fix the login",
    model: "opus",
    effort: "high",
    permissionMode: "own",
    fastMode: false,
    ...input,
  };
}

describe("SessionService keeping the last screen of a session", () => {
  let bed: TaskCreationBed;
  let sessions: SessionService;

  async function boot(
    overrides: { provide: symbol; useValue: unknown }[] = [],
  ): Promise<void> {
    bed = await bootTaskCreation({ overrides });
    sessions = bed.module.get(SessionService);
  }

  afterEach(async () => {
    await bed.module.close();
  });

  it("keeps the last screen of a session and gives it back, the latest one only", async () => {
    await boot();
    await sessions.create(newSession());

    await sessions.keepScreen(FIRST, "first run");
    await sessions.keepScreen(FIRST, "$ claude\nDone.");

    await expect(sessions.lastScreen(FIRST)).resolves.toBe("$ claude\nDone.");
    await expect(sessions.lastScreen(SECOND)).resolves.toBeNull();
  });

  it("keeps a screen at the size limit and nothing past it, the screen kept before staying", async () => {
    await boot();
    await sessions.create(newSession());
    await sessions.create(newSession({ id: SECOND }));
    await sessions.keepScreen(SECOND, "earlier");

    await sessions.keepScreen(FIRST, "x".repeat(MAX_CHARS));
    await sessions.keepScreen(SECOND, "x".repeat(MAX_CHARS + 1));

    expect((await sessions.lastScreen(FIRST))?.length).toBe(MAX_CHARS);
    await expect(sessions.lastScreen(SECOND)).resolves.toBe("earlier");
  });

  it("keeps nothing for a session it does not know, nor for an archived one", async () => {
    await boot();
    await sessions.create(newSession());
    await archiveSession(bed.module, { sessionId: FIRST, at: bed.clock.now() });

    await sessions.keepScreen(FIRST, "after the archive");
    await sessions.keepScreen(UNKNOWN, "of no session");

    await expect(sessions.lastScreen(FIRST)).resolves.toBeNull();
    await expect(sessions.lastScreen(UNKNOWN)).resolves.toBeNull();
  });

  it("forgets the screen of a session it archives, and keeps the other sessions' screens", async () => {
    await boot();
    await sessions.create(newSession());
    await sessions.create(newSession({ id: SECOND }));
    await sessions.keepScreen(FIRST, "one");
    await sessions.keepScreen(SECOND, "two");

    await sessions.archive(FIRST);

    await expect(sessions.lastScreen(FIRST)).resolves.toBeNull();
    await expect(sessions.lastScreen(SECOND)).resolves.toBe("two");
  });

  it("forgets the screens of every session of a task, and only of that task", async () => {
    await boot();
    await sessions.create(newSession());
    await sessions.create(newSession({ id: SECOND }));
    await sessions.create(newSession({ id: THIRD, taskId: OTHER_TASK }));
    await sessions.keepScreen(FIRST, "one");
    await sessions.keepScreen(SECOND, "two");
    await sessions.keepScreen(THIRD, "three");

    await sessions.forgetScreens(TASK);

    await expect(sessions.lastScreen(FIRST)).resolves.toBeNull();
    await expect(sessions.lastScreen(SECOND)).resolves.toBeNull();
    await expect(sessions.lastScreen(THIRD)).resolves.toBe("three");
  });

  it("never throws when a screen cannot be kept, and logs why", async () => {
    await boot([
      {
        provide: SESSION_SCREEN_REPOSITORY,
        useValue: {
          save: () => Promise.reject(new Error("disk full")),
        },
      },
    ]);
    await sessions.create(newSession());

    await expect(sessions.keepScreen(FIRST, "lost")).resolves.toBeUndefined();

    expect(
      bed.logger.entries
        .filter((entry) => entry.level === "error")
        .map((entry) => entry.message),
    ).toEqual(["the last screen of a session could not be kept"]);
  });
});
