import { Injectable } from "@nestjs/common";
import { EventsHandler, type IEventHandler } from "@nestjs/cqrs";
import { OutsideDocumentService } from "@repo/core/modules/document/services/outside-document/outside-document.service";
import { TaskFolderSignalService } from "@repo/core/modules/document/services/task-folder-signal/task-folder-signal.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { SessionFileWrittenEvent } from "@repo/core/modules/session/domain/session/session-file-written.event";
import { SessionReplyEndedEvent } from "@repo/core/modules/session/domain/session/session-reply-ended.event";

@EventsHandler(SessionFileWrittenEvent, SessionReplyEndedEvent)
@Injectable()
export class DocumentSessionService implements IEventHandler<
  SessionFileWrittenEvent | SessionReplyEndedEvent
> {
  private readonly logger: LoggerPort;

  public constructor(
    private readonly outside: OutsideDocumentService,
    private readonly signals: TaskFolderSignalService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "document" });
  }

  public handle(event: SessionFileWrittenEvent | SessionReplyEndedEvent): void {
    if (event instanceof SessionFileWrittenEvent) {
      this.outside.written(event.taskId, event.path).catch((error: unknown) => {
        this.logger.error("a file a session wrote could not be offered", {
          taskId: event.taskId,
          sessionId: event.sessionId,
          err: error,
        });
      });
      return;
    }
    this.signals.runBehind(() => this.signals.rescan(event.taskId));
  }
}
