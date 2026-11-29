import { Injectable } from "@nestjs/common";
import { EventsHandler, type IEventHandler } from "@nestjs/cqrs";
import { TaskFolderSignalService } from "@repo/core/modules/document/services/task-folder-signal/task-folder-signal.service";
import { TaskStateChangedEvent } from "@repo/core/modules/task/domain/task/task-state-changed.event";
import { WorktreeReadyEvent } from "@repo/core/modules/worktree/domain/worktree/worktree-ready.event";

@EventsHandler(TaskStateChangedEvent, WorktreeReadyEvent)
@Injectable()
export class DocumentTurnService implements IEventHandler<
  TaskStateChangedEvent | WorktreeReadyEvent
> {
  public constructor(private readonly signals: TaskFolderSignalService) {}

  public handle(event: TaskStateChangedEvent | WorktreeReadyEvent): void {
    if (event instanceof TaskStateChangedEvent && event.state === "off") {
      this.signals.runBehind(() => this.signals.turnOff(event.taskId));
      return;
    }
    this.signals.runBehind(() => this.signals.rescan(event.taskId));
  }
}
