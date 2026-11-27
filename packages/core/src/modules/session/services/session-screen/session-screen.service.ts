import { Inject, Injectable } from "@nestjs/common";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import {
  SESSION_SCREEN_REPOSITORY,
  type SessionScreenRepositoryPort,
} from "@repo/core/modules/session/database/session-screen/session-screen.repository.port";
import {
  SESSION_REPOSITORY,
  type SessionRepositoryPort,
} from "@repo/core/modules/session/database/session/session.repository.port";
import { SessionScreenAggregate } from "@repo/core/modules/session/domain/session-screen/session-screen.aggregate";
import { SessionWriteService } from "@repo/core/modules/session/services/session-write/session-write.service";

const SESSION_SCREEN_MAX_CHARS = 256 * 1024;

@Injectable()
export class SessionScreenService {
  private readonly logger: LoggerPort;

  public constructor(
    @Inject(SESSION_SCREEN_REPOSITORY)
    private readonly screens: SessionScreenRepositoryPort,
    @Inject(SESSION_REPOSITORY)
    private readonly sessions: SessionRepositoryPort,
    private readonly writer: SessionWriteService,
    private readonly clock: ClockService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "session-screen" });
  }

  public async kept(sessionId: string, screen: string): Promise<void> {
    if (screen.length > SESSION_SCREEN_MAX_CHARS) {
      this.logger.warn("the last screen of a session is too long to keep", {
        sessionId,
        chars: screen.length,
      });
      return;
    }
    try {
      await this.writer.run(sessionId, async () => {
        const session = await this.sessions.getById(sessionId);
        if (session === null || session.isArchived()) {
          return;
        }
        await this.screens.save(
          SessionScreenAggregate.keep({
            sessionId,
            taskId: session.taskId,
            screen,
            at: this.clock.now(),
          }),
        );
      });
    } catch (error) {
      this.logger.error("the last screen of a session could not be kept", {
        sessionId,
        err: error,
      });
    }
  }

  public async last(sessionId: string): Promise<string | null> {
    return (await this.screens.getById(sessionId))?.screen ?? null;
  }

  public async forget(sessionId: string): Promise<void> {
    const kept = await this.screens.getById(sessionId);
    if (kept !== null) {
      await this.screens.delete(kept);
    }
  }

  public forgetTask(taskId: string): Promise<void> {
    return this.screens.deleteByTask(taskId);
  }
}
