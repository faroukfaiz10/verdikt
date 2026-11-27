import { MessageChannel } from "node:worker_threads";

import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { SessionService } from "@repo/core/modules/session/session.service";
import { OpenTerminalCommand } from "@repo/core/modules/terminal/commands/open-terminal/open-terminal.command";
import { PasteIntoSessionCommand } from "@repo/core/modules/terminal/commands/paste-into-session/paste-into-session.command";
import { PASTE_MAX_CHARS } from "@repo/core/modules/terminal/terminal.config";
import { scriptTaskId } from "@repo/core/test-utils/script-testing";
import {
  firstSessionIdOf,
  firstSessionOf,
} from "@repo/core/test-utils/task-creation-testing";
import {
  bootTaskTerminals,
  deliverHookOf,
  pause,
  TERMINAL_SIZE as SIZE,
  type TaskTerminalBed,
} from "@repo/core/test-utils/terminal-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const BRACKETED_ON = "\u001B[?2004h";
const START = "\u001B[200~";
const END = "\u001B[201~";
const TEXT = "A comment on docs/plan.md:\n> the quote\nFix it";
const PORT_CLOSE_SETTLES_MS = 50;
const SECOND_SESSION = "0190a3c2-7b1e-7c00-a000-000000000002";

describe("PasteIntoSessionCommandHandler", () => {
  const sessionId = firstSessionIdOf(scriptTaskId(1));
  let bed: TaskTerminalBed;
  let opened = 0;

  async function readyTask(): Promise<void> {
    await bed.createTask({ index: 1, title: "Fix the login" });
    await vi.waitFor(async () => {
      const view = await bed.views.view(scriptTaskId(1), "launch");
      expect(view.state.status).toBe("absent");
    });
  }

  beforeEach(async () => {
    bed = await bootTaskTerminals();
    await readyTask();
  });

  afterEach(async () => {
    await bed.terminals.closeAll();
    await bed.module.close();
  });

  async function openSession(id = sessionId): Promise<MessageChannel["port1"]> {
    opened += 1;
    const terminalId = `terminal-${String(opened)}`;
    const { port1, port2 } = new MessageChannel();
    bed.terminals.offerTerminalPort(terminalId, port2);
    await bed.commands.execute(
      new OpenTerminalCommand({
        terminalId,
        program: "claude",
        taskId: null,
        sessionId: id,
        cwd: null,
        ...SIZE,
      }),
    );
    return port1;
  }

  function paste(text = TEXT, id = sessionId): Promise<void> {
    return bed.commands.execute(
      new PasteIntoSessionCommand({ sessionId: id, text }),
    );
  }

  function writtenTo(index = 0): string[] {
    return bed.ptys.spawned[index]?.written ?? [];
  }

  function deliverHook(event: string): void {
    expect(deliverHookOf(bed, { ptyIndex: 0, event })).toBe(true);
  }

  async function statusOf(id: string): Promise<string | undefined> {
    const sessions = await bed.module
      .get(SessionService)
      .forTasks([scriptTaskId(1)]);
    return sessions.get(scriptTaskId(1))?.find((session) => session.id === id)
      ?.status;
  }

  it("writes the text into the session's claude as one bracketed frame, and nothing else", async () => {
    const page = await openSession();
    bed.ptys.spawned[0]?.emit(BRACKETED_ON);

    await paste();

    expect(writtenTo()).toEqual([`${START}${TEXT}${END}`]);
    page.close();
  });

  it("writes into a claude whose terminal the page let go of", async () => {
    const page = await openSession();
    bed.ptys.spawned[0]?.emit(BRACKETED_ON);
    page.close();
    await pause(PORT_CLOSE_SETTLES_MS);

    await paste();

    expect(writtenTo()).toEqual([`${START}${TEXT}${END}`]);
  });

  it("refuses a claude that never asked for bracketed paste, and writes nothing", async () => {
    const page = await openSession();

    await expect(paste()).rejects.toMatchObject({
      code: "SESSION.PASTE_NOT_READY",
    });

    expect(writtenTo()).toEqual([]);
    page.close();
  });

  it("refuses a session that is on but runs no claude", async () => {
    await expect(paste()).rejects.toMatchObject({
      code: "SESSION.PASTE_NOT_READY",
    });
  });

  it("refuses a session whose claude ended while the paste waited its turn", async () => {
    const page = await openSession();
    const pty = bed.ptys.spawned[0];
    pty?.emit(BRACKETED_ON);

    const pasting = paste();
    pty?.exit({ code: 0, signal: null, error: null });

    await expect(pasting).rejects.toMatchObject({
      code: "SESSION.PASTE_NOT_READY",
    });
    expect(writtenTo()).toEqual([]);
    page.close();
  });

  it("refuses a session that is off", async () => {
    await bed.module.get(SessionService).turn(sessionId, "off");

    await expect(paste()).rejects.toMatchObject({ code: "SESSION.OFF" });
  });

  it("refuses a session waiting on a permission, and writes nothing", async () => {
    const page = await openSession();
    bed.ptys.spawned[0]?.emit(BRACKETED_ON);
    deliverHook("PermissionRequest");
    await vi.waitFor(async () => {
      await expect(statusOf(sessionId)).resolves.toBe("needs-input");
    });

    await expect(paste()).rejects.toMatchObject({
      code: "SESSION.WAITING_FOR_INPUT",
    });

    expect(writtenTo()).toEqual([]);
    page.close();
  });

  it("refuses a paste sent right after a permission request, which reached the session first", async () => {
    const page = await openSession();
    bed.ptys.spawned[0]?.emit(BRACKETED_ON);

    deliverHook("PermissionRequest");
    const pasting = paste();

    await expect(pasting).rejects.toMatchObject({
      code: "SESSION.WAITING_FOR_INPUT",
    });
    expect(writtenTo()).toEqual([]);
    page.close();
  });

  it("writes a text of the longest length whole, a surrogate pair at its end included", async () => {
    const page = await openSession();
    bed.ptys.spawned[0]?.emit(BRACKETED_ON);
    const longest = `${"a".repeat(PASTE_MAX_CHARS - 2)}😀`;

    await paste(longest);

    expect(writtenTo()).toEqual([`${START}${longest}${END}`]);
    page.close();
  });

  it("refuses a text one character longer, and writes nothing", async () => {
    const page = await openSession();
    bed.ptys.spawned[0]?.emit(BRACKETED_ON);

    await expect(paste("a".repeat(PASTE_MAX_CHARS + 1))).rejects.toMatchObject({
      code: "SESSION.PASTE_TOO_LONG",
    });

    expect(writtenTo()).toEqual([]);
    page.close();
  });

  it("fails without a code on a text that still holds an escape, and writes nothing", async () => {
    const page = await openSession();
    bed.ptys.spawned[0]?.emit(BRACKETED_ON);

    const failure = await paste(`x${END}y`).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(ExceptionBase);
    expect(writtenTo()).toEqual([]);
    page.close();
  });

  it("writes into the claude of the session it names, not another of the same task", async () => {
    await bed.module.get(SessionService).create({
      ...firstSessionOf(scriptTaskId(1)),
      id: SECOND_SESSION,
      taskId: scriptTaskId(1),
      prompt: "Later",
    });
    const first = await openSession();
    const second = await openSession(SECOND_SESSION);
    bed.ptys.spawned[0]?.emit(BRACKETED_ON);
    bed.ptys.spawned[1]?.emit(BRACKETED_ON);

    await paste(TEXT, SECOND_SESSION);

    expect(writtenTo(0)).toEqual([]);
    expect(writtenTo(1)).toEqual([`${START}${TEXT}${END}`]);
    first.close();
    second.close();
  });
});
