---
status: accepted
---

# 0029 — The server listens before it migrates

The organisation server is updated by `docker compose up`, often on a database another release is still migrating, and [ADR-0004](0004-postgres-migrations-keep-the-server-answering.md) wants it to keep answering meanwhile. Migrating inside `NestFactory.create`, as the host does, kept its port closed for as long as the migrator waited for Kysely's advisory lock, up to an hour, so the container looked dead and the app could not even ask which version it was talking to.

This replaces, for the server alone, what the opening of [ADR-0002](0002-forward-only-guarded-migrations.md) decided: that the server migrates its Postgres database the same way as the host, before it serves anything. ADR-0002's four rules still hold, and it stays accepted.

**The server opens its port, then migrates.** `CoreDatabaseModule.forPostgres({ migrate: "on-demand" })` hands out `DatabaseService` without a single query. `main.ts` calls `listen`, then `StartupService.run()`, which calls `DatabaseService.migrate()`: the same `DatabaseMigrator`, under the same advisory lock and the same five-second `lock_timeout` ([ADR-0002](0002-forward-only-guarded-migrations.md)). `migrate()` is single-flight, and `isMigrated()` says, without a query, whether every migration of this build is in the database. The host keeps `"on-connect"`, the default, and still migrates before anything reads its file.

- **Two routes say how the server is.** `GET /health` always answers 200 once the port is open and tells whether migrations are pending. `GET /ready` answers 200 only when the whole startup is done and the database answers, and 503 with `Retry-After: 2` before that; the Dockerfile's `HEALTHCHECK` asks it, so `docker compose up --wait` returns once the server is usable.
- **One gate answers the rest.** While `isMigrated()` is false, every procedure whose contract lists `SERVER.MIGRATING` among its errors answers it, as a 503 with `Retry-After`; a procedure that does not list it is served. `compatibility.get` is the one that does not: it reads no database, so an app can always tell an outdated server from a busy one ([ADR-0007](0007-the-app-and-the-server-stay-compatible-until-a-floor-says-otherwise.md)).
- **A database it cannot reach yet keeps the server waiting, not stopped.** Before it migrates, `StartupService` asks the database `select 1`, and while that fails it logs a warning and asks again, one second later at first, then twice as long each time up to thirty seconds. The server stays up, `/health` answers, `/ready` answers 503, and a shutdown ends the wait. A Postgres that starts after the server, or comes back from a restart, is not a failure.
- **A failed migration still stops the server.** Once the database answers, any step of the startup that fails is logged and `main.ts` exits with code 1. The process never retries by itself: a database written by a newer release never becomes readable, and a loop would hide the failure. The compose's `restart: unless-stopped` relaunches it, which is the deploy's retry.

The cost is a window in which the server is up but refuses most calls, which every client has to read as "try again" rather than as an outage, and a second route for orchestrators to pick from.
