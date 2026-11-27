---
status: accepted
---

# 0120 — The server waits for its database and probes its LISTEN client

[ADR-0029](0029-the-server-listens-before-it-migrates.md) has the server open its port, then migrate, and stop when the migration fails. A Postgres that starts after the server, or restarts under it, made it stop too, though nothing was wrong but the order of the containers. [ADR-0093](0093-the-server-pokes-over-a-versioned-websocket-outside-openapi.md) has one `pg` client in `LISTEN` relay the commits to the poke sockets, and open a new one when it fails; a frozen backend or a half-open connection never fails it, so the server could wait on it forever and poke nobody.

This replaces the bullet of ADR-0029 "A failed migration still stops the server" and adds a sentence to ADR-0093's section "The commit notifies, and a reconnect catches up by reading the counter". Both stay accepted.

**A database it cannot reach yet keeps the server waiting, not stopped.** Before it migrates, `StartupService` asks the database `select 1`, and while that fails it logs a warning and asks again, one second later at first, then twice as long each time, up to thirty seconds. The server stays up, `/health` answers, `/ready` answers 503, and a shutdown ends the wait.

**Once the database answers, a failed startup still stops the server.** Any step of the startup that fails after that is logged, and `main.ts` exits with code 1. The process never retries by itself: a database written by a newer release never becomes readable, and a loop would hide the failure. The compose's `restart: unless-stopped` relaunches it, which is the deploy's retry.

**The LISTEN client is probed.** Its TCP keepalive starts after 30 s, and every 30 s the server asks it `select 1`. A client that has not answered the previous probe by the next round counts as failed, and the server replaces it as ADR-0093 says: it listens again, reads `sync_counter` and pokes every organisation with its number.

Set aside: stopping on an unreachable database and leaving the retry to the compose, which restarts the container in a loop and hides the cause behind its restarts; retrying a failed migration in the process, for the reason ADR-0029 gives; relying on the TCP keepalive alone, which a backend that still answers TCP but no longer runs queries passes.
