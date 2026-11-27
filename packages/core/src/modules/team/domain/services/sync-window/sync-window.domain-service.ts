import { Injectable } from "@nestjs/common";

const SYNC_WINDOW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

type SyncWindowPlace = "kept" | "outside" | "gone";

interface WindowedTask {
  archivedAt: Date | null;
  deleted: boolean;
}

@Injectable()
export class SyncWindowDomainService {
  public place(task: WindowedTask, now: Date): SyncWindowPlace {
    if (task.deleted) {
      return "gone";
    }
    if (task.archivedAt === null) {
      return "kept";
    }
    return task.archivedAt.getTime() > this.edge(now).getTime()
      ? "kept"
      : "outside";
  }

  public edge(now: Date): Date {
    return new Date(now.getTime() - SYNC_WINDOW_DAYS * DAY_MS);
  }
}
