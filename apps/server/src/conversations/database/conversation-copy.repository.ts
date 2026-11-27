import { Inject, Injectable } from "@nestjs/common";
import { sql } from "kysely";

import {
  CONVERSATIONS_DB,
  type ConversationsDb,
  type ConversationsTransaction,
} from "~/conversations/database/conversations.tables";
import type {
  ChunkClaim,
  CopyHead,
  HeldChunk,
} from "~/conversations/domain/services/chunk/chunk.domain-service";

export interface NewChunk extends ChunkClaim {
  storedSize: number;
  at: Date;
}

export type NewCopy = Omit<ChunkClaim, "seq" | "start" | "rawSize" | "hash"> & {
  at: Date;
};

export interface LockedCopy {
  head(): Promise<CopyHead | null>;
  held(seq: number): Promise<HeldChunk | null>;
  open(copy: NewCopy): Promise<boolean>;
  keptBytes(organizationId: string): Promise<number>;
  addChunk(chunk: NewChunk): Promise<void>;
}

function toHead(row: {
  org_id: string;
  owner: string;
  task_id: string;
  session_id: string;
  conversation_id: string;
  chunks: number;
  raw_bytes: number;
}): CopyHead {
  return {
    organizationId: row.org_id,
    owner: row.owner,
    taskId: row.task_id,
    sessionId: row.session_id,
    conversationId: row.conversation_id,
    chunks: row.chunks,
    rawBytes: row.raw_bytes,
  };
}

class TransactionCopy implements LockedCopy {
  public constructor(
    private readonly trx: ConversationsTransaction,
    private readonly copyId: string,
  ) {}

  public async head(): Promise<CopyHead | null> {
    const row = await this.trx
      .selectFrom("conversation_copy")
      .select([
        "org_id",
        "owner",
        "task_id",
        "session_id",
        "conversation_id",
        "chunks",
        "raw_bytes",
      ])
      .where("id", "=", this.copyId)
      .forUpdate()
      .executeTakeFirst();
    return row === undefined ? null : toHead(row);
  }

  public async held(seq: number): Promise<HeldChunk | null> {
    const row = await this.trx
      .selectFrom("conversation_chunk")
      .select(["start", "hash"])
      .where("copy_id", "=", this.copyId)
      .where("seq", "=", seq)
      .executeTakeFirst();
    return row ?? null;
  }

  public async open(copy: NewCopy): Promise<boolean> {
    const created = await this.trx
      .insertInto("conversation_copy")
      .values({
        id: this.copyId,
        org_id: copy.organizationId,
        owner: copy.owner,
        task_id: copy.taskId,
        session_id: copy.sessionId,
        conversation_id: copy.conversationId,
        chunks: 0,
        raw_bytes: 0,
        stored_bytes: 0,
        created_at: copy.at,
        updated_at: copy.at,
      })
      .onConflict((conflict) => conflict.column("id").doNothing())
      .returning("id")
      .executeTakeFirst();
    return created !== undefined;
  }

  public async keptBytes(organizationId: string): Promise<number> {
    const { kept } = await this.trx
      .selectFrom("conversation_copy")
      .select(sql<string>`coalesce(sum(stored_bytes), 0)`.as("kept"))
      .where("org_id", "=", organizationId)
      .executeTakeFirstOrThrow();
    return Number(kept);
  }

  public async addChunk(chunk: NewChunk): Promise<void> {
    await this.trx
      .insertInto("conversation_chunk")
      .values({
        copy_id: this.copyId,
        seq: chunk.seq,
        start: chunk.start,
        raw_size: chunk.rawSize,
        stored_size: chunk.storedSize,
        hash: chunk.hash,
        created_at: chunk.at,
      })
      .execute();
    await this.trx
      .updateTable("conversation_copy")
      .set((eb) => ({
        chunks: eb("chunks", "+", 1),
        raw_bytes: eb("raw_bytes", "+", chunk.rawSize),
        stored_bytes: eb("stored_bytes", "+", chunk.storedSize),
        updated_at: chunk.at,
      }))
      .where("id", "=", this.copyId)
      .execute();
  }
}

@Injectable()
export class ConversationCopyRepository {
  public constructor(
    @Inject(CONVERSATIONS_DB) private readonly db: ConversationsDb,
  ) {}

  public withCopy<T>(
    copyId: string,
    work: (copy: LockedCopy) => Promise<T>,
  ): Promise<T> {
    return this.db
      .transaction()
      .execute((trx) => work(new TransactionCopy(trx, copyId)));
  }
}
