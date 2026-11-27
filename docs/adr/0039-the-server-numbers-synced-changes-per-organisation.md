---
status: accepted
---

# 0039 — The server numbers synced changes per organisation, and SQLite carries no `sync_seq`

The technology choices ask for this decision before the first synced table: sync is pulled as "the changes after N", so something must give each change an N that a client can trust. The first synced table, `task`, arrives before any server, and nothing is sent to a server until the sync does; what must be settled now is what the columns of a synced table look like, since `SyncedTableColumns` is frozen from the first release.

**The server numbers, per organisation, in commit order.** When the server applies a change, it takes the next number of the change's organisation under a row lock held by the transaction that writes the change, so the order of the numbers is the order of the commits. A Postgres sequence was set aside: a slower transaction can commit a smaller number after a client has already read "after N", and that change would never reach it.

**`sync_seq` exists on Postgres only.** The column, a `bigint`, and its index `(org_id, sync_seq)` are added to each synced table of the server with the sync. A client reads "the changes after N", deleted rows included, since a deletion is a change (ADR-0003).

**A machine keeps a cursor and an outbox, not a number per row.** Each machine keeps, per organisation, the last number it pulled, and the changes it has yet to send in an outbox written in the same transaction as the row (ADR-0018); both are tables only the host has, created with the sync. The rows written before the first connection are sent whole at that connection, read through the `(org_id, updated_at)` index that every synced table already has.

**The last write the server applies wins.** `updated_at` stays the author's time, shown to people; the order that decides between two writes is the server's numbering.

So `SyncedTableColumns` adds nothing for sync on SQLite, and can be frozen as it is. Until accounts exist, `org_id` and `owner` come from a local identity the host mints once and keeps. The cost is a row lock per organisation on every write the server applies, which serialises the writes of one organisation, and a first sync that sends every row a machine wrote offline.
