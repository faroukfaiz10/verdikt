---
status: accepted
---

# 0002 — Forward-only, guarded database migrations

Each desktop install keeps its data in one SQLite file the app migrates at boot, and the server migrates its Postgres database through the same `DatabaseMigrator` in `packages/db`, once its port is open ([ADR-0029](0029-the-server-listens-before-it-migrates.md)). A user cannot be asked to repair a half-migrated file, and an app can be downgraded or run next to an older copy, so migrations follow four rules:

- **Forward-only.** A migration has an `up` and no `down`. A schema change is undone by a new migration, never by rolling one back, because a `down` that drops columns loses data and is never exercised.
- **An older app refuses a newer database.** Before it migrates, the migrator compares the migrations the database has run with the ones the code knows. If the database holds one the code does not know, it throws `DatabaseFromNewerVersionError` and touches nothing. The host reports it as its own `HOST_FATAL` reason, and the desktop app tells the user to update Verdikt instead of restarting the host in a loop.
- **SQLite migrations are atomic.** Kysely runs SQLite migrations without a transaction, so the migrator opens one itself: it turns foreign keys off, runs the whole pending list and its bookkeeping inside `BEGIN IMMEDIATE`, runs `PRAGMA foreign_key_check`, and commits only when that finds nothing. Any failure rolls back to the file as it was, and foreign keys are restored either way. `BEGIN IMMEDIATE` also takes the write lock first, so a second process waits on `busy_timeout` and then finds nothing pending. Postgres keeps Kysely's own single transaction and advisory lock.
- **A backup precedes each SQLite migration.** When a file that has run migrations has more pending, the SQLite dialect adapter copies it with `VACUUM INTO` to `<file>.<time>.<last migration>.bak` next to it, and keeps the three most recent. The copy is written under a `.tmp` name the rotation does not count and renamed only once complete, so a failed backup cannot chase out a good one; what a crash leaves is removed at the next opening. A fresh file, an in-memory database and a run with nothing pending get no backup, and Postgres gets none: server backups are an operations concern.

Each opening of the SQLite file sets, in this order, `auto_vacuum = INCREMENTAL`, `journal_mode = WAL`, `synchronous = NORMAL`, `foreign_keys = ON`, `busy_timeout = 5000`, `journal_size_limit = 33554432` and `temp_store = MEMORY`. `auto_vacuum` comes first because SQLite silently ignores it once the file has a journal mode or tables, which also means a file created without it stays in mode 0. `temp_store = MEMORY` does not make `VACUUM INTO` use more memory (87 MB of RSS on a 445 MB file with either value), but a plain `VACUUM` does (605 MB against 87 MB), so running one requires `temp_store = FILE` first.

The file, its `-wal` and `-shm` and its backups are private to the user (mode 600). The file, its `-wal` and its `-shm` are repaired at each opening so older installs are covered; a backup gets its mode when it is written. A failed `chmod` is logged and never stops the app.

The cost is that a release cannot be rolled back by migrating down: a user who downgrades must restore a backup or reinstall the newer version.
