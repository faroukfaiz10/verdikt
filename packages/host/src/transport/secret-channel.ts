import { randomUUID } from "node:crypto";

import type { SecretCipher } from "@repo/core/modules/secret-store/adapters/secret-store/secret-store.port";
import {
  HOST_SECRET_REQUEST,
  type HostSecretAction,
  type HostSecretAnswer,
  type HostSecretRequest,
} from "@repo/host/host-protocol";

export type SecretChannelOptions = {
  send: (request: HostSecretRequest) => void;
  timeoutMs: number;
  onUnknownAnswer?: () => void;
};

type Pending = {
  resolve: (text: string | null) => void;
  timer: NodeJS.Timeout;
};

export class SecretChannel implements SecretCipher {
  private readonly pending = new Map<string, Pending>();
  private lost = false;

  public constructor(private readonly options: SecretChannelOptions) {}

  public encrypt(plain: string): Promise<string | null> {
    return this.ask("encrypt", plain);
  }

  public decrypt(cipher: string): Promise<string | null> {
    return this.ask("decrypt", cipher);
  }

  public answer(message: HostSecretAnswer): void {
    if (!this.settle(message.id, message.text)) {
      this.options.onUnknownAnswer?.();
    }
  }

  public parentLost(): void {
    this.lost = true;
    for (const id of this.pending.keys()) {
      this.settle(id, null);
    }
  }

  private ask(action: HostSecretAction, text: string): Promise<string | null> {
    if (this.lost) {
      return Promise.resolve(null);
    }
    const id = randomUUID();
    const answered = Promise.withResolvers<string | null>();
    const timer = setTimeout(() => {
      this.settle(id, null);
    }, this.options.timeoutMs);
    timer.unref();
    this.pending.set(id, { resolve: answered.resolve, timer });
    this.options.send({ type: HOST_SECRET_REQUEST, id, action, text });
    return answered.promise;
  }

  private settle(id: string, text: string | null): boolean {
    const waiting = this.pending.get(id) ?? null;
    if (waiting === null) {
      return false;
    }
    clearTimeout(waiting.timer);
    this.pending.delete(id);
    waiting.resolve(text);
    return true;
  }
}
