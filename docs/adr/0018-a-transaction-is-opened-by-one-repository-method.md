---
status: accepted
---

# 0018 — A transaction is opened by one repository method

`RepositoryPort` offered `save(entity, { ignoreTransaction })`, which left the caller to decide what a transaction holds: transactions would have been opened in handlers and services, and passed from call to call. On the host this is dangerous. Kysely runs SQLite on one `better-sqlite3` connection, one query at a time, so while a transaction is open every other query of the app waits; awaiting a file, a process or the network inside it freezes the host, and a query on the outer connection inside it waits for the transaction, which waits for it, forever.

So, as Immich does, a transaction is a detail of the repository:

- **`save` opens exactly one transaction**, for one aggregate or a list of them, and `ignoreTransaction` is gone. Every write method of a repository does the same, so the rows it writes land together or not at all.
- **A command writes one aggregate**, through one repository.
- **A module table that is no aggregate has no repository and no transaction**: a service of the module injects its `<MODULE>_DB` and runs one query per call on it.
- **Two writes that must land together are one repository method named after the operation**, such as `supersede(previous, next)`, which opens the transaction itself. No port names `Kysely`, `Transaction` or `ControlledTransaction`, so no caller can hold or pass one.
- **Inside a transaction, the code awaits and returns only queries built on the transaction.** Whatever else the write needs, from the clock to a file, is ready before the transaction opens.
- **The sync's outbox will be written in the same transaction**, by the repository that writes the row, so a change and its record of being sent cannot part.

Lint rules in `verdikt-persistence` hold this: `transaction-only-in-repository` allows `.transaction()` in a `*.repository.ts` alone, `transaction-calls-only-the-transaction` refuses an awaited or returned value not built on the transaction, any use of the outer connection inside one and any `startTransaction()`, `port-hides-the-database` keeps the three types out of ports outside `modules/database`, and `handler-writes-one-repository` refuses a command handler that writes through two repositories. Specs may break the first two to stage a lock.

The cost is a repository method per atomic operation, and a transaction that cannot call a helper taking the transaction: its queries are written inline, in the method that opened it.
