import { LoggingService } from "@repo/core/modules/logging/logging.service";
import type {
  PokeClosure,
  PokeListener,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";
import type { ServerService } from "@repo/core/modules/server/server.service";
import type { SyncPort } from "@repo/core/modules/sync/adapters/sync/sync.port";
import { SyncPokeService } from "@repo/core/modules/sync/services/sync-poke/sync-poke.service";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { beforeEach, describe, expect, it } from "vitest";

class ScriptedSockets {
  public readonly listeners: PokeListener[] = [];
  public closes = 0;
  public closeAtOnce: PokeClosure | null = null;

  public watch(listener: PokeListener): { close(): void } {
    this.listeners.push(listener);
    if (this.closeAtOnce !== null) {
      listener.closed(this.closeAtOnce);
    }
    return {
      close: () => {
        this.closes += 1;
      },
    };
  }

  public get last(): PokeListener {
    const listener = this.listeners.at(-1);
    if (listener === undefined) {
      throw new Error("no socket was opened");
    }
    return listener;
  }
}

describe("SyncPokeService", () => {
  let sockets: ScriptedSockets;
  let checks: number;
  let wakes: number;
  let pokes: SyncPokeService;

  beforeEach(() => {
    sockets = new ScriptedSockets();
    checks = 0;
    wakes = 0;
    const server = {
      check: () => {
        checks += 1;
        return Promise.resolve();
      },
    };
    pokes = new SyncPokeService(
      sockets as unknown as SyncPort,
      server as unknown as ServerService,
      new LoggingService(new FakeLoggerAdapter()),
    );
  });

  function open(): void {
    pokes.open(() => {
      wakes += 1;
    });
  }

  it("opens one socket, keeps the highest sequence heard, and wakes the engine at each poke", () => {
    open();
    open();

    sockets.last.poke(7);
    sockets.last.poke(3);

    expect(sockets.listeners).toHaveLength(1);
    expect([pokes.latestSeq, wakes]).toEqual([7, 2]);
  });

  it.each([
    ["signed-out", 1],
    ["lost", 1],
    ["refused", 0],
    ["unreachable", 0],
  ] as const)(
    "on a socket closed as %s, checks the server %i time(s) and opens a new one at the next run",
    (why, checked) => {
      open();

      sockets.last.closed(why);
      open();

      expect([checks, wakes, sockets.listeners.length]).toEqual([
        checked,
        0,
        2,
      ]);
    },
  );

  it("forgets what it heard once closed, and hears nothing more from that socket", () => {
    open();
    sockets.last.poke(7);
    const closedOne = sockets.last;

    pokes.close();
    closedOne.poke(9);
    closedOne.closed("lost");

    expect([pokes.latestSeq, wakes, checks, sockets.closes]).toEqual([
      0, 1, 0, 1,
    ]);
  });

  it("asks for one pull after each socket it opens, even with no poke above the cursor", () => {
    open();
    const first = pokes.pullDue(0);
    pokes.pulled();
    const after = pokes.pullDue(0);
    sockets.last.closed("lost");
    open();

    expect([first, after, pokes.pullDue(0)]).toEqual([true, false, true]);
  });

  it("asks for a pull when a poke goes past the cursor", () => {
    open();
    pokes.pulled();

    sockets.last.poke(4);

    expect([pokes.pullDue(4), pokes.pullDue(3)]).toEqual([false, true]);
  });

  it.each(["signed-out", "lost"] as const)(
    "checks once when the socket its check reopened closes as %s before it hears a change, until a change is heard",
    (why) => {
      open();
      sockets.last.poke(5);
      sockets.last.closed(why);
      open();
      sockets.last.poke(5);
      sockets.last.closed(why);
      const quiet = checks;
      open();
      sockets.last.poke(5);
      sockets.last.poke(6);
      sockets.last.closed(why);

      expect([quiet, checks]).toEqual([1, 2]);
    },
  );

  it("checks again after a closure once the app woke it on purpose", () => {
    open();
    sockets.last.closed("lost");
    open();
    sockets.last.closed("lost");

    pokes.close();
    open();
    sockets.last.closed("lost");

    expect(checks).toBe(2);
  });

  it("opens again after a socket that closed while it was being opened", () => {
    sockets.closeAtOnce = "unreachable";
    open();
    sockets.closeAtOnce = null;

    open();

    expect(sockets.listeners).toHaveLength(2);
  });
});
