import { Injectable } from "@nestjs/common";
import { EventsHandler, type IEventHandler } from "@nestjs/cqrs";
import { ServerStateChangedEvent } from "@repo/core/modules/server/domain/server/server-state-changed.event";
import { TaskStateChangedEvent } from "@repo/core/modules/task/domain/task/task-state-changed.event";
import { SharedFolderService } from "@repo/core/modules/team/services/shared-folder/shared-folder.service";

type SharedFolderEvent = ServerStateChangedEvent | TaskStateChangedEvent;

@EventsHandler(ServerStateChangedEvent, TaskStateChangedEvent)
@Injectable()
export class SharedFolderEventsService implements IEventHandler<SharedFolderEvent> {
  public constructor(private readonly folders: SharedFolderService) {}

  public handle(event: SharedFolderEvent): void {
    if (event instanceof ServerStateChangedEvent) {
      if (event.connected) {
        void this.folders.retry();
      }
      return;
    }
    if (event.state === "on") {
      void this.folders.restored(event.taskId);
    }
  }
}
