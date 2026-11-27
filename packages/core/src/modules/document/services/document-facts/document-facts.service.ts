import { Inject, Injectable } from "@nestjs/common";
import {
  DOCUMENT_DB,
  type DocumentDb,
} from "@repo/core/modules/document/database/document.tables";

@Injectable()
export class DocumentFactsService {
  public constructor(@Inject(DOCUMENT_DB) private readonly db: DocumentDb) {}

  public async updatedAts(
    taskIds: readonly string[],
  ): Promise<Map<string, Date[]>> {
    const dates = new Map<string, Date[]>(
      taskIds.map((taskId) => [taskId, []]),
    );
    if (taskIds.length === 0) {
      return dates;
    }
    const rows = await this.db
      .selectFrom("document")
      .select(["task_id", "updated_at"])
      .where("task_id", "in", taskIds)
      .where("deleted_at", "is", null)
      .execute();
    for (const row of rows) {
      dates.get(row.task_id)?.push(row.updated_at);
    }
    return dates;
  }
}
