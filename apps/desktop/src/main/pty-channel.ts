import { HOST_ENV } from "@repo/host/host-protocol";
import type { MessagePortMain } from "electron";

export type PtyChannelHost = {
  onReady(listener: () => void): void;
  onExit(listener: () => void): void;
  linkPtyProcess(port: MessagePortMain): void;
};

export type PtyChannelPtyProcess = {
  onReady(listener: () => void): void;
  onExit(listener: () => void): void;
  link(port: MessagePortMain): void;
  start(): void;
  suspend(): Promise<void>;
};

export type PtyChannelOptions = {
  host: PtyChannelHost;
  ptyProcess: PtyChannelPtyProcess;
  createChannel(): { port1: MessagePortMain; port2: MessagePortMain };
};

export class PtyChannel {
  private hostUp = false;
  private ptyProcessUp = false;

  public constructor(private readonly options: PtyChannelOptions) {}

  public listen(): void {
    const { host, ptyProcess } = this.options;
    host.onReady(() => this.hostReady());
    host.onExit(() => this.hostGone());
    ptyProcess.onReady(() => this.ptyProcessReady());
    ptyProcess.onExit(() => this.ptyProcessGone());
  }

  private hostReady(): void {
    this.hostUp = true;
    this.options.ptyProcess.start();
    this.link();
  }

  private hostGone(): void {
    this.hostUp = false;
    this.ptyProcessUp = false;
    void this.options.ptyProcess.suspend();
  }

  private ptyProcessReady(): void {
    this.ptyProcessUp = true;
    this.link();
  }

  private ptyProcessGone(): void {
    this.ptyProcessUp = false;
  }

  private link(): void {
    if (!this.hostUp || !this.ptyProcessUp) {
      return;
    }
    const { port1, port2 } = this.options.createChannel();
    this.options.host.linkPtyProcess(port1);
    this.options.ptyProcess.link(port2);
  }
}

export function runsPtyProcess(env: NodeJS.ProcessEnv): boolean {
  return env[HOST_ENV.adapters] !== "fake";
}
