---
status: accepted
---

# 0124 — An unknown visibility reads as private and is written back unchanged

ADR-0040 lets an app six months old store a visibility a newer server sends it, and keep it as it came. The mappers that read a pulled task, comment thread or comment still checked `visibility` against the values this app knows, so a row a newer server marked with a new value, such as `team`, was skipped whole: the task or the comment never reached the user.

**A pulled row with a visibility this app does not know is kept.** The remote mappers ask only for a non-empty text; `SyncedTable.visibility` is typed as text, since SQLite holds whatever the server sent.

**It reads as `private`, the most restrictive value this app knows.** `readVisibility` in `@repo/db/synced-table/synced-table` gives the known value, or `private` for anything else, and the aggregates' `visibility` goes through it. A value this app does not know may share a row less widely than the organisation, so nothing that reads the visibility may treat such a row more openly than `private`.

**A local save writes the stored value back.** The aggregates keep the raw text as `storedVisibility`, and the mappers persist that, so an outbox push after a rename never turns a newer client's `team` into `private` on the server. A task's state follows the same rule (ADR-0048).

Rejected: skipping the row, which hid a task or a comment from its own owner; reading it as `organization`, the default, which would show more widely a row its author shared less widely; writing back the restricted value, which would overwrite the newer client's choice on the server.
