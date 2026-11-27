import type { Logger } from "@repo/logging/logger";
import type { IpcMainEvent } from "electron";

export type SenderCheck = {
  request: string;
  logger: Pick<Logger, "warn">;
  isTrustedOrigin(origin: string): boolean;
};

export function isTrustedSender(
  event: Pick<IpcMainEvent, "sender" | "senderFrame">,
  check: SenderCheck,
): boolean {
  const frame = event.senderFrame;
  if (!frame || frame !== event.sender.mainFrame) {
    check.logger.warn(`${check.request} from a subframe refused`);
    return false;
  }
  if (!check.isTrustedOrigin(frame.origin)) {
    check.logger.warn(`${check.request} from an untrusted origin refused`, {
      origin: frame.origin,
    });
    return false;
  }
  return true;
}
