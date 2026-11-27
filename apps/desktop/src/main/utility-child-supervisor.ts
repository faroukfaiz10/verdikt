import { HOST_SERVICE } from "@repo/host/host-protocol";
import { PTY_PROCESS_SERVICE } from "@repo/host/pty-process-protocol";
import type { Logger, LogSink } from "@repo/logging/logger";
import {
  type MessagePortMain,
  utilityProcess,
  type UtilityProcess,
} from "electron";

import {
  hidePrivateKeys,
  type HostStream,
  hostLogLine,
  splitLines,
} from "./host-output.js";
import {
  nextRestartAttempt,
  restartDelay,
  restartsExhausted,
  type RestartPolicy,
} from "./restart-policy.js";

export type ChildSettings = {
  logger: Logger;
  output: LogSink;
  run: string;
  policy: RestartPolicy;
  stopTimeoutMs: number;
  killTimeoutMs: number;
};

export type ChildControl = {
  generation: number;
  ready(): number;
  extendBoot(deadlineMs: number): void;
  halt(): void;
};

type ChildService = typeof HOST_SERVICE | typeof PTY_PROCESS_SERVICE;

export type UtilityChildOptions<Message> = ChildSettings & {
  entry: string;
  service: ChildService;
  env(): NodeJS.ProcessEnv;
  shutdownMessage: object;
  isMessage(value: unknown): value is Message;
  onMessage(message: Message, control: ChildControl): void;
  onSpawn(): void;
  onExit(): void;
  onGiveUp(): void;
};

export type StoppableChild = { name: string; stop(): Promise<void> };

const PROCESS_TITLES: Readonly<Record<ChildService, string>> = {
  [HOST_SERVICE]: "Verdikt Host",
  [PTY_PROCESS_SERVICE]: "Verdikt PTY",
};

const PROCESS_NAMES: Readonly<Record<ChildService, string>> = {
  [HOST_SERVICE]: "host",
  [PTY_PROCESS_SERVICE]: "pty process",
};

export class UtilityChildSupervisor<Message> {
  private child: UtilityProcess | null = null;
  private spawnedAt = 0;
  private readyAt: number | null = null;
  private generation = 0;
  private attempt = 0;
  private restartTimer: NodeJS.Timeout | null = null;
  private stopping: Promise<void> | null = null;
  private suspending: Promise<void> | null = null;
  private halted = false;

  public constructor(private readonly options: UtilityChildOptions<Message>) {}

  public start(): void {
    if (this.stopping !== null || this.halted) {
      return;
    }
    if (this.suspending !== null) {
      void this.suspending.then(() => this.start());
      return;
    }
    if (this.child === null && this.restartTimer === null) {
      this.spawn();
    }
  }

  public startAfresh(): void {
    if (this.halted) {
      this.halted = false;
      this.attempt = 0;
    }
    this.start();
  }

  public isClosed(): boolean {
    return this.stopping !== null || (this.halted && this.child === null);
  }

  public isHalted(): boolean {
    return this.halted;
  }

  public post(message: object, ports: MessagePortMain[]): boolean {
    if (this.child === null) {
      return false;
    }
    this.child.postMessage(message, ports);
    return true;
  }

  public suspend(): Promise<void> {
    if (this.stopping !== null) {
      return this.stopping;
    }
    this.suspending ??= this.shutdown().finally(() => {
      this.suspending = null;
    });
    return this.suspending;
  }

  public stop(): Promise<void> {
    this.stopping ??=
      this.suspending === null
        ? this.shutdown()
        : this.suspending.then(() => this.shutdown());
    return this.stopping;
  }

  private spawn(): void {
    const { logger } = this.options;
    const name = PROCESS_NAMES[this.options.service];
    this.generation += 1;
    this.spawnedAt = performance.now();
    this.readyAt = null;
    const child = utilityProcess.fork(this.options.entry, [], {
      serviceName: PROCESS_TITLES[this.options.service],
      stdio: "pipe",
      env: this.options.env(),
    });
    this.child = child;
    const generation = this.generation;
    const armBootTimer = (deadlineMs: number): NodeJS.Timeout =>
      setTimeout(() => {
        logger.error(`${name} boot timed out`, {
          pid: child.pid,
          generation,
        });
        forceKill(child.pid);
      }, deadlineMs);
    let bootTimer = armBootTimer(this.options.policy.bootDeadlineMs);
    this.capture(child.stdout, "stdout");
    this.capture(child.stderr, "stderr");
    child.on("spawn", () => {
      logger.info(`${name} spawned`, { pid: child.pid, generation });
    });
    const control: ChildControl = {
      generation,
      ready: () => {
        clearTimeout(bootTimer);
        const now = performance.now();
        if (generation === this.generation) {
          this.readyAt = now;
        }
        return now - this.spawnedAt;
      },
      extendBoot: (deadlineMs) => {
        clearTimeout(bootTimer);
        bootTimer = armBootTimer(deadlineMs);
      },
      halt: () => {
        this.halted = true;
      },
    };
    child.on("message", (message: unknown) => {
      if (this.options.isMessage(message)) {
        this.options.onMessage(message, control);
      }
    });
    child.on("exit", (code) => {
      clearTimeout(bootTimer);
      this.onExit(child, code);
    });
    this.options.onSpawn();
  }

  private capture(
    stream: NodeJS.ReadableStream | null,
    name: HostStream,
  ): void {
    if (stream === null) {
      return;
    }
    const { output, run, service } = this.options;
    const splitter = splitLines(
      hidePrivateKeys((line) => {
        output.write(
          hostLogLine(line, { stream: name, run, time: new Date(), service }),
        );
      }),
    );
    stream.on("data", (chunk: Buffer) => splitter.push(chunk));
    stream.on("end", () => splitter.end());
  }

  private onExit(child: UtilityProcess, code: number): void {
    if (this.child !== child) {
      return;
    }
    this.child = null;
    this.options.onExit();
    const { logger } = this.options;
    const name = PROCESS_NAMES[this.options.service];
    if (this.stopping !== null || this.suspending !== null) {
      logger.info(`${name} stopped`, { code });
      return;
    }
    if (this.halted) {
      logger.warn(
        `${name} exited and will not restart: retrying cannot fix its boot error`,
        { code },
      );
      return;
    }
    const now = performance.now();
    const uptimeMs = now - this.spawnedAt;
    this.attempt = nextRestartAttempt(this.options.policy, {
      attempt: this.attempt,
      readyForMs: this.readyAt === null ? null : now - this.readyAt,
    });
    if (restartsExhausted(this.options.policy, this.attempt)) {
      this.halted = true;
      logger.error(`${name} keeps failing, giving up on restarting it`, {
        code,
        uptimeMs: Math.round(uptimeMs),
        attempt: this.attempt,
      });
      this.options.onGiveUp();
      return;
    }
    const delayMs = restartDelay(this.options.policy, this.attempt);
    logger.warn(`${name} exited, restarting`, {
      code,
      uptimeMs: Math.round(uptimeMs),
      delayMs,
      attempt: this.attempt,
    });
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      if (this.stopping === null && this.suspending === null) {
        this.spawn();
      }
    }, delayMs);
  }

  private async shutdown(): Promise<void> {
    if (this.restartTimer !== null) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    const child = this.child;
    if (child === null) {
      return;
    }
    const exited = new Promise<void>((resolve) => {
      child.once("exit", () => resolve());
    });
    const { logger, stopTimeoutMs, killTimeoutMs } = this.options;
    const name = PROCESS_NAMES[this.options.service];
    child.postMessage(this.options.shutdownMessage, []);
    if (await exitsWithin(exited, stopTimeoutMs)) {
      this.child = null;
      return;
    }
    logger.warn(`${name} did not stop in time, killing it`, {
      pid: child.pid,
    });
    child.kill();
    if (await exitsWithin(exited, killTimeoutMs)) {
      this.child = null;
      return;
    }
    logger.warn(`${name} ignored the kill, sending it SIGKILL`, {
      pid: child.pid,
    });
    forceKill(child.pid);
    if (!(await exitsWithin(exited, killTimeoutMs))) {
      logger.error(`${name} did not exit, quitting without it`, {
        pid: child.pid,
      });
    }
    this.child = null;
  }
}

async function exitsWithin(
  exited: Promise<void>,
  timeoutMs: number,
): Promise<boolean> {
  const timedOut = Promise.withResolvers<false>();
  const timer = setTimeout(() => timedOut.resolve(false), timeoutMs);
  const result = await Promise.race([
    exited.then(() => true),
    timedOut.promise,
  ]);
  clearTimeout(timer);
  return result;
}

function forceKill(pid: number | undefined): void {
  if (pid === undefined) {
    return;
  }
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    return;
  }
}

export async function stopInTurn(
  children: StoppableChild[],
  logger: Logger,
): Promise<void> {
  for (const child of children) {
    await child.stop().catch((error: unknown) => {
      logger.error(`${child.name} shutdown failed`, { err: error });
    });
  }
}
