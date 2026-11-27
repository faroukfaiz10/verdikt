---
status: accepted
---

# 0004 — Postgres migrations keep the server answering

The organisation server is shared and keeps answering while a release migrates its Postgres database during a rolling deploy, and ADR-0002 keeps every pending Postgres migration in Kysely's single transaction. A migration that waits for a table lock queues every later query on that table behind it, and one that holds the lock while it scans or rewrites a populated table stops the server for as long as that takes. So, on Postgres only:

- **A migration waits five seconds for a lock, then fails.** `DatabaseMigrator` sets the session `lock_timeout` on the connection it migrates through and resets it after the run, so a migration that cannot get its lock rolls back the whole run and the deploy retries, instead of stalling every query. Kysely's own advisory lock keeps its longer wait, since only migrators queue behind it.
- **A migration does not hold a lock while it scans a table it did not create.** `verdikt-db/postgres-locking-change-is-acknowledged` rejects an index, a unique or primary key constraint, a validated foreign key or check constraint, `SET NOT NULL` and a type change on such a table. An index is created with its table, because `CREATE INDEX CONCURRENTLY` cannot run inside the migrator's transaction; a constraint is added `not valid` and validated in a later migration; NOT NULL is proven by a validated check first; a type changes by expand and contract. `acknowledged.locking` waives the rule when the table is known to be small.

The cost is that an index on a populated table needs the runner to learn to run one migration outside the transaction first, and that a migration blocked for five seconds fails the deploy rather than waiting.
