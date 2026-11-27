import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely, Transaction } from "kysely";

export const ACCOUNTS_DB = Symbol("ACCOUNTS_DB");

export type AccountsTables = ModuleTables<
  "auth_user" | "auth_session" | "auth_account" | "link" | "server_setting"
>;

export type AccountsDb = Kysely<AccountsTables>;

export type AccountsTransaction = Transaction<AccountsTables>;
