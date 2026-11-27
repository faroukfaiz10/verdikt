import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely, Transaction } from "kysely";

export const CONVERSATIONS_DB = Symbol("CONVERSATIONS_DB");

export type ConversationsTables = ModuleTables<
  "conversation_copy" | "conversation_chunk"
>;

export type ConversationsDb = Kysely<ConversationsTables>;

export type ConversationsTransaction = Transaction<ConversationsTables>;
