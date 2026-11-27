---
status: accepted
---

# 0040 — Every SQLite table is STRICT, and `visibility` has no CHECK on SQLite

This partly replaces ADR-0003, at its column types and its CHECK on `visibility`; the rest of ADR-0003 stands. The technology choices ask for `STRICT` in `SyncedTableColumns` before the first module, and for no CHECK on the SQLite side on a set that will grow, such as `visibility`. Both have to land before the first release, since a released table can only be rebuilt.

**Every SQLite table is `STRICT`.** A plain SQLite table stores a value of any type in any column, so a bug that writes a number into a `text` column goes unseen until a reader breaks. `SyncedTableColumns#addTo` ends the table with `strict` on SQLite, and a table only the host has writes `.modifyEnd(sql\`strict\`)`in its migration, with the reason`raw-sql-is-acknowledged`asks for. The`preference` table, released without it, is rebuilt by three migrations: create the strict table, copy the rows, drop the old table and rename the new one. The schema consistency spec (`packages/core/src/test-utils/synced-schema.spec.ts`) refuses any table of the migrated schema that is not strict, so no lint rule had to exempt the released `0001` migration.

**A synced column is `text`, `integer` or `real` on SQLite.** A `STRICT` table accepts no other declared type. Postgres keeps `text`, `integer`, `bigint`, `boolean`, `double precision`, `timestamptz` and `jsonb`; SQLite stores a `boolean` or a `bigint` as `integer`, a `double precision` as `real`, and a timestamp or a JSON as `text`. `verdikt-db/synced-column-type-is-portable` holds the two lists.

**`visibility` has no CHECK on SQLite, keeps it on Postgres, and defaults to `organization`.** An app six months old must be able to store a visibility a newer server sends it, and keep it as it came; the server, which judges security, still refuses a value it does not know. In the MVP every row is shared with the organisation, so the default is `organization`. A closed set that will never grow is still `text` with a CHECK on both sides.

The cost is three migrations to rebuild a table of a handful of rows, and a SQLite column type that differs from its Postgres twin, which the schema consistency spec maps.
