import { Injectable } from "@nestjs/common";
import type { ManagedPty } from "@repo/core/modules/pty/pty.service";
import {
  SessionPasteNotReadyException,
  SessionPasteTooLongException,
} from "@repo/core/modules/session/domain/session/session.exceptions";
import { SessionService } from "@repo/core/modules/session/session.service";
import type { PasteIntoSessionProps } from "@repo/core/modules/terminal/commands/paste-into-session/paste-into-session.command";
import { PASTE_MAX_CHARS } from "@repo/core/modules/terminal/terminal.config";

@Injectable()
export class SessionPasteService {
  public constructor(private readonly sessions: SessionService) {}

  public async paste(
    { sessionId, text }: PasteIntoSessionProps,
    livePty: () => ManagedPty | null,
  ): Promise<void> {
    if (text.length > PASTE_MAX_CHARS) {
      throw new SessionPasteTooLongException(
        `a paste holds at most ${String(PASTE_MAX_CHARS)} characters`,
        { metadata: { sessionId, length: text.length } },
      );
    }
    await this.sessions.paste(sessionId, async () => {
      const pty = livePty();
      const outcome = pty === null ? "gone" : await pty.paste(text);
      if (outcome === "unsafe") {
        throw new Error("a paste reached the pty with a control left in it");
      }
      if (outcome !== "pasted") {
        throw new SessionPasteNotReadyException(
          "the session has no prompt ready for a paste",
          { metadata: { sessionId, outcome } },
        );
      }
    });
  }
}
