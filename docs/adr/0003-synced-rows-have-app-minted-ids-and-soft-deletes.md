---
status: accepted
---

# 0003 — Synced rows have app-minted ids and are soft-deleted

A table that syncs between a desktop's SQLite file and the organisation's Postgres is built with `SyncedTableColumns` in `packages/db`, and a row of it can be created, changed and deleted on a machine that is offline, then applied on the others later and in any order. So a synced table follows four rules, set before any business table exists:

- **The app mints the id.** `id` is `text` holding a UUIDv7 the app generates, the only primary key of the table. A database-numbered key (`autoIncrement`, identity, `serial`) would hand two offline machines the same id, and a second or composite key would let two copies of one row disagree on what makes it the same row. UUIDv7 keeps ids in creation order, so the primary key index stays compact.
- **A row is deleted by setting `deleted_at`.** The tombstone is a change like any other: it moves `updated_at` and syncs. A hard delete leaves nothing to sync, so no foreign key on a synced table cascades or sets null; the app soft-deletes the dependants itself.
- **Column types exist on both sides.** A synced column is `text`, `integer`, `bigint`, `boolean` or `double precision`, plus `timestamptz` and `jsonb` on Postgres where SQLite uses ISO-8601 `text`, so a value means the same thing on both. There are no enums, arrays, bounded strings or zone-less timestamps; a closed set of values is `text` with a CHECK.
- **Sync reads by organisation and last change.** Each synced table has the `(org_id, updated_at)` index that `SyncedTableColumns#createSyncIndex` creates, in the migration that creates the table.

`verdikt-db` enforces these on every migration. The cost is that ids are 36-character strings instead of integers, deleted rows stay in both databases until a later purge decides otherwise, and referential cleanup is the app's job rather than the database's.
