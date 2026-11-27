import { Inject, Injectable } from "@nestjs/common";
import {
  COMMENT_DB,
  type CommentDb,
} from "@repo/core/modules/comment/database/comment.tables";
import { ANCHOR } from "@repo/core/modules/comment/mappers/comment-thread.mapper";
import type {
  CommentAcknowledgeInput,
  CommentArgs,
  CommentDropInput,
  CommentKind,
  CommentOutboxPageInput,
  CommentSaveArgs,
  CommentThreadSaveArgs,
  CommentUploadPageInput,
  CommentUploadScope,
  CommentOutboxEntry,
} from "@repo/core/modules/comment/services/comment-outbox/comment-outbox.types";
import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import type { CommentThreadTable } from "@repo/db/synced/tables/comment-thread.table";
import type { CommentTable } from "@repo/db/synced/tables/comment.table";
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

const COMMENT_FIELDS = [
  "comment.id",
  "comment.visibility",
  "comment.created_at",
  "comment.updated_at",
  "comment.deleted_at",
  "comment.thread_id",
  "comment.body",
  "comment.edited_at",
] as const;

type Unstamped<Row> = Omit<Row, "org_id" | "owner">;

type SyncedFields = Pick<
  Selectable<CommentTable>,
  "id" | "visibility" | "created_at" | "updated_at" | "deleted_at"
>;

function syncedArgsOf(row: SyncedFields) {
  return {
    id: row.id,
    visibility: row.visibility,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    deletedAt: row.deleted_at?.toISOString() ?? null,
  };
}

function threadArgsOf(
  row: Unstamped<Selectable<CommentThreadTable>>,
): CommentThreadSaveArgs {
  return {
    ...syncedArgsOf(row),
    taskId: row.task_id,
    path: row.path,
    anchor: ANCHOR.parse(row.anchor_json),
    resolvedAt: row.resolved_at?.toISOString() ?? null,
    resolvedBy: row.resolved_by,
  };
}

function commentArgsOf(
  row: Unstamped<Selectable<CommentTable>>,
): CommentSaveArgs {
  return {
    ...syncedArgsOf(row),
    threadId: row.thread_id,
    body: row.body,
    editedAt: row.edited_at?.toISOString() ?? null,
  };
}

function afterDate(after: CommentUploadPageInput["after"]): Date {
  return after?.updatedAt ?? new Date(0);
}

@Injectable()
export class CommentOutboxService {
  public constructor(@Inject(COMMENT_DB) private readonly db: CommentDb) {}

  public async open(orgId: string): Promise<void> {
    await this.db
      .deleteFrom("comment_outbox_target")
      .where("org_id", "<>", orgId)
      .execute();
    await this.db
      .insertInto("comment_outbox_target")
      .values({ org_id: orgId })
      .onConflict((conflict) => conflict.column("org_id").doNothing())
      .execute();
  }

  public async close(): Promise<void> {
    await this.db.deleteFrom("comment_outbox_target").execute();
  }

  public async waiting(orgId: string): Promise<number> {
    const row = await this.db
      .selectFrom("comment_outbox")
      .select((eb) => eb.fn.countAll<number | string>().as("waiting"))
      .where("org_id", "=", orgId)
      .executeTakeFirstOrThrow();
    return Number(row.waiting);
  }

  public async restamp(
    { orgId, owner }: WriteIdentity,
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
    await this.db
      .updateTable("comment")
      .set({ org_id: orgId, owner })
      .where("id", "in", (eb) =>
        eb
          .selectFrom("comment")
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
    const [thread, comment] = await Promise.all([
      this.db
        .selectFrom("comment_thread")
        .select("id")
        .where((where) =>
          where.or([where("org_id", "<>", orgId), where("owner", "<>", owner)]),
        )
        .limit(1)
        .executeTakeFirst(),
      this.db
        .selectFrom("comment")
        .select("id")
        .where((where) =>
          where.or([where("org_id", "<>", orgId), where("owner", "<>", owner)]),
        )
        .limit(1)
        .executeTakeFirst(),
    ]);
    return thread !== undefined || comment !== undefined;
  }

  public async uploadPage<Kind extends CommentKind>(
    input: CommentUploadPageInput<Kind>,
  ): Promise<CommentArgs[Kind][]> {
    const pages: {
      [K in CommentKind]: (
        input: CommentUploadPageInput,
      ) => Promise<CommentArgs[K][]>;
    } = {
      thread: (page) => this.threadPage(page),
      comment: (page) => this.commentPage(page),
    };
    return pages[input.kind](input);
  }

  public async uploadCount(scope: CommentUploadScope): Promise<number> {
    const query =
      scope.kind === "thread"
        ? this.threadsInScope(scope)
        : this.commentsInScope(scope);
    const row = await query
      .select((eb) => eb.fn.countAll<number | string>().as("count"))
      .executeTakeFirstOrThrow();
    return Number(row.count);
  }

  public async outboxPage<Kind extends CommentKind>({
    kind,
    orgId,
    limit,
  }: CommentOutboxPageInput<Kind>): Promise<CommentOutboxEntry<Kind>[]> {
    const pages: {
      [K in CommentKind]: () => Promise<CommentOutboxEntry<K>[]>;
    } = {
      thread: () => this.threadOutboxPage(orgId, limit),
      comment: () => this.commentOutboxPage(orgId, limit),
    };
    return pages[kind]();
  }

  public async acknowledge({
    kind,
    orgId,
    sent,
  }: CommentAcknowledgeInput): Promise<void> {
    if (sent.length === 0) {
      return;
    }
    await this.db
      .deleteFrom("comment_outbox")
      .where("org_id", "=", orgId)
      .where("kind", "=", kind)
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

  public async drop({ kind, orgId, ids }: CommentDropInput): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.db
      .deleteFrom("comment_outbox")
      .where("org_id", "=", orgId)
      .where("kind", "=", kind)
      .where("row_id", "in", ids)
      .execute();
  }

  private async threadPage({
    after,
    limit,
    ...scope
  }: CommentUploadPageInput): Promise<CommentThreadSaveArgs[]> {
    const rows = await this.threadsInScope(scope)
      .select(THREAD_FIELDS)
      .$if(after !== null, (query) =>
        query.where((where) =>
          where.or([
            where("comment_thread.updated_at", ">", afterDate(after)),
            where.and([
              where("comment_thread.updated_at", "=", afterDate(after)),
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

  private async commentPage({
    after,
    limit,
    ...scope
  }: CommentUploadPageInput): Promise<CommentSaveArgs[]> {
    const rows = await this.commentsInScope(scope)
      .select(COMMENT_FIELDS)
      .$if(after !== null, (query) =>
        query.where((where) =>
          where.or([
            where("comment.updated_at", ">", afterDate(after)),
            where.and([
              where("comment.updated_at", "=", afterDate(after)),
              where("comment.id", ">", after?.id ?? ""),
            ]),
          ]),
        ),
      )
      .orderBy("comment.updated_at")
      .orderBy("comment.id")
      .limit(limit)
      .execute();
    return rows.map(commentArgsOf);
  }

  private async threadOutboxPage(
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

  private async commentOutboxPage(
    orgId: string,
    limit: number,
  ): Promise<CommentOutboxEntry<"comment">[]> {
    const rows = await this.db
      .selectFrom("comment_outbox")
      .innerJoin("comment", "comment.id", "comment_outbox.row_id")
      .select([...COMMENT_FIELDS, "comment_outbox.revision"])
      .where("comment_outbox.org_id", "=", orgId)
      .where("comment_outbox.kind", "=", "comment")
      .orderBy("comment.updated_at")
      .orderBy("comment.id")
      .limit(limit)
      .execute();
    return rows.map(({ revision, ...row }) => ({
      args: commentArgsOf(row),
      revision,
    }));
  }

  private threadsInScope({ orgId, since }: CommentUploadScope) {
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

  private commentsInScope({ orgId, since }: CommentUploadScope) {
    return this.db
      .selectFrom("comment")
      .innerJoin("comment_thread", "comment_thread.id", "comment.thread_id")
      .where("comment.org_id", "=", orgId)
      .$if(since === null, (query) =>
        query
          .where("comment.deleted_at", "is", null)
          .where("comment_thread.deleted_at", "is", null),
      )
      .$if(since !== null, (query) =>
        query.where("comment.updated_at", ">", since ?? new Date(0)),
      );
  }
}
