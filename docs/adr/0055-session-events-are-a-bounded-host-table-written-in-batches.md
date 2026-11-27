---
status: accepted
---

# 0055 — Session events are a bounded host table written in batches

Every hook report of [ADR-0053](0053-claude-code-reports-to-a-loopback-hook-receiver-opened-at-the-first-start.md) and every end of a session's process is kept locally, for a later screen and for diagnosis. A busy reply sends a report for each tool, a report can weigh megabytes, and the host's SQLite is one connection on one thread ([ADR-0018](0018-a-transaction-is-opened-by-one-repository-method.md)).

**A kept event is a second aggregate of the `session` module, in a table only the host has.** `SessionEventAggregate` is one row of `session_event`: the session, the conversation id the report carried, the receiver's number (0 for the end of the process), the event's name or `ProcessExit`, the status it led to, the payload and the size it had. Its id is a UUIDv7 the host mints at reception, so ids sort by time, as synced rows do ([ADR-0003](0003-synced-rows-have-app-minted-ids-and-soft-deletes.md)), without soft delete since nothing syncs this table. The table is STRICT, claimed by the `session` module next to `session` ([ADR-0017](0017-each-module-reaches-only-its-tables-typed-by-hand-and-read-the-same-on-both-databases.md), [ADR-0040](0040-every-sqlite-table-is-strict.md)), and the server never sees it.

**The payload is cut when the event is buffered.** Strings stop at 512 characters, saying how many were cut, arrays at 20 items, nesting at 6 levels; above 4 KiB only the first-level keys and their scalars remain. A body of megabytes is let go at once, and the payload goes through `versionedJson`.

**Events are written in batches, never on the status's path.** The status is applied first; recording only pushes to a buffer. A batch is written as soon as 100 wait, or 500 ms after the first one began to wait: one repository call, one transaction. Only one batch is written at a time; while it is, events wait in the buffer, up to 1,000, after which the oldest are dropped and counted in a warning. No timer runs while nothing waits. What waits is written before the database closes at shutdown, once the hook receiver has stopped admitting reports; an event that still arrives after that is lost and counted in a warning. A process that ends after the host began to quit (`SessionService.quitting()`) is not recorded, since `SessionService.ended` writes nothing then. A report older than one already applied is still kept, with the status it found.

**The table keeps the most recent 100,000 events.** At the host's start and after each 1,000 written, one query deletes what lies beyond. The worst case, every payload at 4 KiB, is about 400 MB; a usual payload is far smaller.

Rejected: one write per event, a transaction per tool call; a bound in days, which bounds nothing in size; the whole body, which can weigh megabytes; an entity under the `session` aggregate, since a repository persists an aggregate.
