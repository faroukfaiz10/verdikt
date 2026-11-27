import type { MessagePortEnd } from "@repo/core/libs/process/message-port";

export const PTY_PROCESS_LINK = Symbol("PTY_PROCESS_LINK");

export interface PtyProcessLinkPort {
  connect(channel: MessagePortEnd): void;
}
