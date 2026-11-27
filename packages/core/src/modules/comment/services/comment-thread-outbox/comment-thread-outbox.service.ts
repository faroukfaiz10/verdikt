import { Inject, Injectable } from "@nestjs/common";
import type {
  SyncOutbox,
  SyncSent,
  SyncUploadPageInput,
  SyncUploadScope,
  SyncWriter,
} from "@repo/core/libs/sync/sync-outbox";
import {
  COMMENT_DB,
  type CommentDb,
} from "@repo/core/modules/comment/database/comment.tables";
import { ANCHOR } from "@repo/core/modules/comment/mappers/comment-thread.mapper";
import { CommentOutboxTargetService } from "@repo/core/modules/comment/services/comment-outbox-target/comment-outbox-target.service";
import type {
  CommentOutboxEntry,
  CommentThreadSaveArgs,
} from "@repo/core/modules/comment/services/comment-outbox/comment-outbox.types";
import type { CommentThreadTable } from "@repo/db/synced/tables/comment-thread.table";
import type { Selectable } from "kysely";

const THREAD_FIELDS = [
  "comment_thread.id",
  "comment_thread.visibility",
  "comment_thread.created_at",
  "comment_thread.updated_at",
  "comment_thread.deleted_at",
  "comment_thread.task_id",
  "comment_thread.path",
  "comment_thread.anchor_json",
  "comment_thread.resolved_at",
  "comment_thread.resolved_by",
] as const;

function threadArgsOf(
  row: Omit<Selectable<CommentThreadTable>, "org_id" | "owner">,
): CommentThreadSaveArgs {
  return {
    id: row.id,
    visibility: row.visibility,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    deletedAt: row.deleted_at?.toISOString() ?? null,
    taskId: row.task_id,
    path: row.path,
    anchor: ANCHOR.parse(row.anchor_json),
    resolvedAt: row.resolved_at?.toISOString() ?? null,
    resolvedBy: row.resolved_by,
  };
}

@Injectable()
export class CommentThreadOutboxService implements SyncOutbox<CommentThreadSaveArgs> {
  public readonly name = "commentThread.save";

  public constructor(
    @Inject(COMMENT_DB) private readonly db: CommentDb,
    private readonly target: CommentOutboxTargetService,
  ) {}

  public open(orgId: string): Promise<void> {
    return this.target.open(orgId);
  }

  public close(): Promise<void> {
    return this.target.close();
  }

  public async waiting(orgId: string): Promise<number> {
    const row = await this.db
      .selectFrom("comment_outbox")
      .select((eb) => eb.fn.countAll<number | string>().as("waiting"))
      .where("org_id", "=", orgId)
      .where("kind", "=", "thread")
      .executeTakeFirstOrThrow();
    return Number(row.waiting);
  }

  public async restamp(
    { orgId, owner }: SyncWriter,
    limit: number,
  ): Promise<boolean> {
    await this.db
      .updateTable("comment_thread")
      .set((eb) => ({
        org_id: orgId,
        owner,
        resolved_by: eb
          .case()
          .when("resolved_by", "is", null)
          .then(null)
          .else(owner)
          .end(),
      }))
      .where("id", "in", (eb) =>
        eb
          .selectFrom("comment_thread")
          .select("id")
          .where((where) =>
            where.or([
              where("org_id", "<>", orgId),
              where("owner", "<>", owner),
            ]),
          )
          .orderBy("id")
          .limit(limit),
      )
      .execute();
    const left = await this.db
      .selectFrom("comment_thread")
      .select("id")
      .where((where) =>
        where.or([where("org_id", "<>", orgId), where("owner", "<>", owner)]),
      )
      .limit(1)
      .executeTakeFirst();
    return left !== undefined;
  }

  public async uploadPage({
    after,
    limit,
    ...scope
  }: SyncUploadPageInput): Promise<CommentThreadSaveArgs[]> {
    const since = after?.updatedAt ?? new Date(0);
    const rows = await this.inScope(scope)
      .select(THREAD_FIELDS)
      .$if(after !== null, (query) =>
        query.where((where) =>
          where.or([
            where("comment_thread.updated_at", ">", since),
            where.and([
              where("comment_thread.updated_at", "=", since),
              where("comment_thread.id", ">", after?.id ?? ""),
            ]),
          ]),
        ),
      )
      .orderBy("comment_thread.updated_at")
      .orderBy("comment_thread.id")
      .limit(limit)
      .execute();
    return rows.map(threadArgsOf);
  }

  public async uploadCount(scope: SyncUploadScope): Promise<number> {
    const row = await this.inScope(scope)
      .select((eb) => eb.fn.countAll<number | string>().as("count"))
      .executeTakeFirstOrThrow();
    return Number(row.count);
  }

  public async outboxPage(
    orgId: string,
    limit: number,
  ): Promise<CommentOutboxEntry<"thread">[]> {
    const rows = await this.db
      .selectFrom("comment_outbox")
      .innerJoin("comment_thread", "comment_thread.id", "comment_outbox.row_id")
      .select([...THREAD_FIELDS, "comment_outbox.revision"])
      .where("comment_outbox.org_id", "=", orgId)
      .where("comment_outbox.kind", "=", "thread")
      .orderBy("comment_thread.updated_at")
      .orderBy("comment_thread.id")
      .limit(limit)
      .execute();
    return rows.map(({ revision, ...row }) => ({
      args: threadArgsOf(row),
      revision,
    }));
  }

  public async acknowledge(
    orgId: string,
    sent: readonly SyncSent[],
  ): Promise<void> {
    if (sent.length === 0) {
      return;
    }
    await this.db
      .deleteFrom("comment_outbox")
      .where("org_id", "=", orgId)
      .where("kind", "=", "thread")
      .where((where) =>
        where.or(
          sent.map(({ id, revision }) =>
            where.and([
              where("row_id", "=", id),
              where("revision", "=", revision),
            ]),
          ),
        ),
      )
      .execute();
  }

  public async drop(orgId: string, ids: readonly string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.db
      .deleteFrom("comment_outbox")
      .where("org_id", "=", orgId)
      .where("kind", "=", "thread")
      .where("row_id", "in", ids)
      .execute();
  }

  private inScope({ orgId, since }: SyncUploadScope) {
    return this.db
      .selectFrom("comment_thread")
      .where("comment_thread.org_id", "=", orgId)
      .$if(since === null, (query) =>
        query.where("comment_thread.deleted_at", "is", null),
      )
      .$if(since !== null, (query) =>
        query.where("comment_thread.updated_at", ">", since ?? new Date(0)),
      );
  }
}
