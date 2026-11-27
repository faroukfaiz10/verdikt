import type { ServerPort } from "@repo/host/rpc/rpc.server";

export type ParentChannel<Incoming, Outgoing> = {
  onMessage(listener: (message: Incoming, ports: ServerPort[]) => void): void;
  onParentLost(listener: () => void): void;
  send(message: Outgoing): void;
};

export type ParentMessageGuard<Incoming> = (
  value: unknown,
) => value is Incoming;

type ParentPortEvent = { data: unknown; ports: ServerPort[] };

type ElectronParentPort = {
  on(event: "message", listener: (event: ParentPortEvent) => void): void;
  postMessage(message: unknown): void;
};

type RepeatingTimer = { stop(): void };

export type ParentWatchOptions = {
  intervalMs: number;
  readParentPid: () => number;
  isAlive: (pid: number) => boolean;
  repeat: (tick: () => void, intervalMs: number) => RepeatingTimer;
};

const PARENT_WATCH_INTERVAL_MS = 500;

export class ParentWatch {
  private readonly parentPid: number;

  public constructor(private readonly options: ParentWatchOptions) {
    this.parentPid = options.readParentPid();
  }

  public isLost(): boolean {
    return (
      this.options.readParentPid() !== this.parentPid ||
      !this.options.isAlive(this.parentPid)
    );
  }

  public onLost(listener: () => void): void {
    let fired = false;
    const timer = this.options.repeat(() => {
      if (fired || !this.isLost()) {
        return;
      }
      fired = true;
      timer.stop();
      listener();
    }, this.options.intervalMs);
  }
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && Reflect.get(error, "code") === "EPERM";
  }
}

function repeatUnref(tick: () => void, intervalMs: number): RepeatingTimer {
  const interval = setInterval(tick, intervalMs);
  interval.unref();
  return { stop: () => clearInterval(interval) };
}

function watchProcessParent(): ParentWatch {
  return new ParentWatch({
    intervalMs: PARENT_WATCH_INTERVAL_MS,
    readParentPid: () => process.ppid,
    isAlive: isProcessAlive,
    repeat: repeatUnref,
  });
}

function ignoreParentGone(): void {}

function isElectronParentPort(port: unknown): port is ElectronParentPort {
  return (
    typeof port === "object" &&
    port !== null &&
    typeof Reflect.get(port, "on") === "function" &&
    typeof Reflect.get(port, "postMessage") === "function"
  );
}

function getParentPort(): ElectronParentPort | null {
  const port: unknown = Reflect.get(process, "parentPort");
  return isElectronParentPort(port) ? port : null;
}

export function createParentChannel<Incoming, Outgoing>(
  accepts: ParentMessageGuard<Incoming>,
): ParentChannel<Incoming, Outgoing> {
  const parentPort = getParentPort();
  if (parentPort) {
    const post = parentPort.postMessage.bind(parentPort);
    const watch = watchProcessParent();
    return {
      onMessage(listener) {
        parentPort.on("message", (event) => {
          if (accepts(event.data)) {
            listener(event.data, event.ports);
          }
        });
      },
      onParentLost(listener) {
        watch.onLost(listener);
      },
      send(message) {
        post(message);
      },
    };
  }
  const send = process.send?.bind(process);
  if (send) {
    const watch = watchProcessParent();
    return {
      onMessage(listener) {
        process.on("message", (message) => {
          if (accepts(message)) {
            listener(message, []);
          }
        });
      },
      onParentLost(listener) {
        process.once("disconnect", listener);
        watch.onLost(listener);
      },
      send(message) {
        send(message, ignoreParentGone);
      },
    };
  }
  return {
    onMessage() {},
    onParentLost() {},
    send(message) {
      process.stdout.write(`${JSON.stringify(message)}\n`);
    },
  };
}
