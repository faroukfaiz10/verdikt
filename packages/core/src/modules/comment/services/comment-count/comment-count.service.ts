import { Inject, Injectable } from "@nestjs/common";
import {
  COMMENT_DB,
  type CommentDb,
} from "@repo/core/modules/comment/database/comment.tables";

export type OpenThreadCounts = ReadonlyMap<string, ReadonlyMap<string, number>>;

interface OpenThreadRow {
  task_id: string;
  path: string;
  open: number | string;
}

@Injectable()
export class CommentCountService {
  public constructor(@Inject(COMMENT_DB) private readonly db: CommentDb) {}

  public async openThreadCounts(
    taskIds: readonly string[] | null,
  ): Promise<OpenThreadCounts> {
    if (taskIds?.length === 0) {
      return new Map();
    }
    const counts = new Map<string, Map<string, number>>();
    const rows = [
      ...(await this.myOpenThreads(taskIds)),
      ...(await this.theirOpenThreads(taskIds)),
    ];
    for (const row of rows) {
      const paths = counts.get(row.task_id) ?? new Map<string, number>();
      paths.set(row.path, (paths.get(row.path) ?? 0) + Number(row.open));
      counts.set(row.task_id, paths);
    }
    return counts;
  }

  public async taskOfThread(threadId: string): Promise<string | null> {
    const mine = await this.db
      .selectFrom("comment_thread")
      .select("task_id")
      .where("id", "=", threadId)
      .executeTakeFirst();
    if (mine !== undefined) {
      return mine.task_id;
    }
    const theirs = await this.db
      .selectFrom("member_comment_thread")
      .select("task_id")
      .where("id", "=", threadId)
      .executeTakeFirst();
    return theirs?.task_id ?? null;
  }

  private myOpenThreads(
    taskIds: readonly string[] | null,
  ): Promise<OpenThreadRow[]> {
    return this.db
      .selectFrom("comment_thread")
      .select((eb) => [
        "task_id",
        "path",
        eb.fn.countAll<number | string>().as("open"),
      ])
      .where("resolved_at", "is", null)
      .where("deleted_at", "is", null)
      .$if(taskIds !== null, (query) =>
        query.where("task_id", "in", taskIds ?? []),
      )
      .groupBy(["task_id", "path"])
      .execute();
  }

  private theirOpenThreads(
    taskIds: readonly string[] | null,
  ): Promise<OpenThreadRow[]> {
    return this.db
      .selectFrom("member_comment_thread")
      .innerJoin(
        "comment_outbox_target",
        "comment_outbox_target.org_id",
        "member_comment_thread.org_id",
      )
      .select((eb) => [
        "member_comment_thread.task_id",
        "member_comment_thread.path",
        eb.fn.countAll<number | string>().as("open"),
      ])
      .where("member_comment_thread.resolved_at", "is", null)
      .$if(taskIds !== null, (query) =>
        query.where("member_comment_thread.task_id", "in", taskIds ?? []),
      )
      .groupBy(["member_comment_thread.task_id", "member_comment_thread.path"])
      .execute();
  }
}
