import { definePlugin } from "../../kit/plugin.js";
import { destructiveChangeIsAcknowledged } from "./destructive-change-is-acknowledged.js";
import { idsAreMintedByTheApp } from "./ids-are-minted-by-the-app.js";
import { migrationExportsOnlyUp } from "./migration-exports-only-up.js";
import { migrationImportsAreFrozen } from "./migration-imports-are-frozen.js";
import { migrationIsListed } from "./migration-is-listed.js";
import { migrationListIsOrdered } from "./migration-list-is-ordered.js";
import { migrationListOnlyLists } from "./migration-list-only-lists.js";
import { postgresLockingChangeIsAcknowledged } from "./postgres-locking-change-is-acknowledged.js";
import { rawSqlIsAcknowledged } from "./raw-sql-is-acknowledged.js";
import { schemaAndDataStayApart } from "./schema-and-data-stay-apart.js";
import { sqliteAddedColumnIsSupported } from "./sqlite-added-column-is-supported.js";
import { sqliteAlterTableIsSupported } from "./sqlite-alter-table-is-supported.js";
import { sqliteNoForeignKeysPragma } from "./sqlite-no-foreign-keys-pragma.js";
import { srcHoldsOnlyKnownFiles } from "./src-holds-only-known-files.js";
import { syncedColumnTypeIsPortable } from "./synced-column-type-is-portable.js";
import { syncedForeignKeysNeverRewriteRows } from "./synced-foreign-keys-never-rewrite-rows.js";
import { syncedTableHasSyncIndex } from "./synced-table-has-sync-index.js";

export default definePlugin("verdikt-db", [
  srcHoldsOnlyKnownFiles,
  migrationListOnlyLists,
  migrationListIsOrdered,
  migrationIsListed,
  migrationExportsOnlyUp,
  migrationImportsAreFrozen,
  destructiveChangeIsAcknowledged,
  rawSqlIsAcknowledged,
  postgresLockingChangeIsAcknowledged,
  schemaAndDataStayApart,
  sqliteAlterTableIsSupported,
  sqliteAddedColumnIsSupported,
  sqliteNoForeignKeysPragma,
  idsAreMintedByTheApp,
  syncedColumnTypeIsPortable,
  syncedForeignKeysNeverRewriteRows,
  syncedTableHasSyncIndex,
]);
