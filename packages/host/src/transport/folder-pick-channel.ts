import { randomUUID } from "node:crypto";

import {
  HOST_PICK_FOLDER,
  type PickFolderMessage,
} from "@repo/host/host-protocol";

export interface FolderPickChannelOptions {
  send: (message: PickFolderMessage) => void;
  newRequestId?: () => string;
}

export class FolderPickChannel {
  private readonly waiting = new Map<string, (path: string | null) => void>();
  private readonly send: (message: PickFolderMessage) => void;
  private readonly newRequestId: () => string;
  private lost = false;

  public constructor({ send, newRequestId }: FolderPickChannelOptions) {
    this.send = send;
    this.newRequestId = newRequestId ?? randomUUID;
  }

  public pick(): Promise<string | null> {
    if (this.lost) {
      return Promise.resolve(null);
    }
    const requestId = this.newRequestId();
    const answered = Promise.withResolvers<string | null>();
    this.waiting.set(requestId, answered.resolve);
    this.send({ type: HOST_PICK_FOLDER, requestId });
    return answered.promise;
  }

  public answer(requestId: string, path: string | null): void {
    const resolve = this.waiting.get(requestId);
    if (resolve === undefined) {
      return;
    }
    this.waiting.delete(requestId);
    resolve(path);
  }

  public parentLost(): void {
    this.lost = true;
    for (const resolve of this.waiting.values()) {
      resolve(null);
    }
    this.waiting.clear();
  }
}
