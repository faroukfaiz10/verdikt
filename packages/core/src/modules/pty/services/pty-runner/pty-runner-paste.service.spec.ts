import { MessageChannel, type MessagePort } from "node:worker_threads";

import { postMessagePortMessage } from "@orpc/client/message-port";
import { FakePtyScreenAdapter } from "@repo/core/modules/pty/adapters/pty-screen/fake-pty-screen.adapter";
import { FakePtyAdapter } from "@repo/core/modules/pty/adapters/pty/fake-pty.adapter";
import { PtyRunnerService } from "@repo/core/modules/pty/services/pty-runner/pty-runner.service";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ON = "\u001B[?2004h";
const FRAME = "\u001B[200~hello\nworld\u001B[201~";

describe("PtyRunnerService pasting into a pty", () => {
  const ports: MessagePort[] = [];

  afterEach(() => {
    for (const port of ports.splice(0)) {
      port.close();
    }
  });

  function pagePort(): MessagePort {
    const page = new MessageChannel();
    ports.push(page.port1);
    return page.port2;
  }

  function running(ptys: FakePtyAdapter) {
    return new PtyRunnerService(
      ptys,
      new FakePtyScreenAdapter(),
      new FakeLoggerAdapter(),
    ).run({
      terminalId: "terminal-1",
      terminalPort: pagePort(),
      onPortClosed: () => {},
      command: "claude",
      args: [],
      cwd: "/",
      env: {},
      size: { cols: 80, rows: 24 },
    });
  }

  it("writes one bracketed frame once the program asked for bracketed paste", async () => {
    const ptys = new FakePtyAdapter();
    const spawned = running(ptys);
    ptys.spawned[0]?.emit(ON);

    await expect(spawned.paste("hello\r\nworld")).resolves.toBe("pasted");

    expect(ptys.spawned[0]?.written).toEqual([FRAME]);
  });

  it("refuses before the program asked for it, and writes nothing", async () => {
    const ptys = new FakePtyAdapter();
    const spawned = running(ptys);

    await expect(spawned.paste("hello")).resolves.toBe("not-bracketed");

    expect(ptys.spawned[0]?.written).toEqual([]);
  });

  it("answers gone once the program exited", async () => {
    const ptys = new FakePtyAdapter();
    const spawned = running(ptys);
    ptys.spawned[0]?.emit(ON);
    ptys.spawned[0]?.exit({ code: 0, signal: null, error: null });
    await spawned.exited;

    await expect(spawned.paste("hello")).resolves.toBe("gone");
  });

  it("answers gone once the pty was disposed", async () => {
    const ptys = new FakePtyAdapter();
    const spawned = running(ptys);
    ptys.spawned[0]?.emit(ON);
    spawned.dispose();

    await expect(spawned.paste("hello")).resolves.toBe("gone");
  });

  describe("over the host's channel", () => {
    let host: MessagePort;
    let replies: unknown[];
    let logger: FakeLoggerAdapter;
    let ptys: FakePtyAdapter;

    beforeEach(() => {
      const link = new MessageChannel();
      host = link.port1;
      ports.push(host);
      const ownReplies: unknown[] = [];
      replies = ownReplies;
      host.on("message", (reply: unknown) => {
        ownReplies.push(reply);
      });
      logger = new FakeLoggerAdapter();
      ptys = new FakePtyAdapter();
      void new PtyRunnerService(ptys, new FakePtyScreenAdapter(), logger).serve(
        link.port2,
      );
    });

    async function spawned(): Promise<void> {
      postMessagePortMessage(
        host,
        {
          type: "spawn",
          requestId: "spawn-1",
          terminalId: "terminal-1",
          spawn: {
            command: "claude",
            args: [],
            cwd: "/",
            env: {},
            size: { cols: 80, rows: 24 },
            statusReports: false,
            lastScreen: false,
          },
        },
        [pagePort()],
      );
      await vi.waitFor(() => {
        expect(replies).toHaveLength(1);
      });
    }

    it("answers a paste with its outcome and the same request id", async () => {
      await spawned();
      ptys.spawned[0]?.emit(ON);

      postMessagePortMessage(host, {
        type: "paste",
        requestId: "paste-1",
        terminalId: "terminal-1",
        text: "hello\nworld",
      });

      await vi.waitFor(() => {
        expect(replies).toContainEqual({
          type: "pasted",
          requestId: "paste-1",
          outcome: "pasted",
        });
      });
      expect(ptys.spawned[0]?.written).toEqual([FRAME]);
    });

    it("answers gone and logs when writing the frame throws", async () => {
      await spawned();
      const pty = ptys.spawned[0];
      pty?.emit(ON);
      if (pty !== undefined) {
        vi.spyOn(pty, "write").mockImplementation(() => {
          throw new Error("EIO");
        });
      }

      postMessagePortMessage(host, {
        type: "paste",
        requestId: "paste-1",
        terminalId: "terminal-1",
        text: "hello",
      });

      await vi.waitFor(() => {
        expect(replies).toContainEqual({
          type: "pasted",
          requestId: "paste-1",
          outcome: "gone",
        });
      });
      expect(logger.entries).toContainEqual(
        expect.objectContaining({ message: "paste into the pty failed" }),
      );
    });

    it("answers gone for a terminal it does not run", async () => {
      postMessagePortMessage(host, {
        type: "paste",
        requestId: "paste-1",
        terminalId: "terminal-unknown",
        text: "hello",
      });

      await vi.waitFor(() => {
        expect(replies).toEqual([
          { type: "pasted", requestId: "paste-1", outcome: "gone" },
        ]);
      });
    });

    it("refuses a paste message without its text", async () => {
      await spawned();

      postMessagePortMessage(host, {
        type: "paste",
        requestId: "paste-1",
        terminalId: "terminal-1",
      });

      await vi.waitFor(() => {
        expect(logger.entries).toContainEqual(
          expect.objectContaining({ message: "pty process message refused" }),
        );
      });
      expect(replies).toHaveLength(1);
    });
  });
});
