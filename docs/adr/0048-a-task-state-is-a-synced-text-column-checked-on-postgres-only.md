---
status: accepted
---

# 0048 — A task's state is a synced text column, checked on Postgres only

A task is on or off, and the archive will add a third state. The state is the user's choice about the task, so it lives on the task and syncs with it, not in a table only the host keeps.

**`task.state` is `text NOT NULL DEFAULT 'on'`, added by `ALTER TABLE` on both databases.** SQLite `0011-add-task-state` and Postgres `0006-add-task-state` add the same column; tasks created before it are on, since their `launch` already ran. ADR-0003 asks a closed set of values to be `text` with a CHECK; ADR-0040 makes the exception for a set that will grow, as `visibility` does: no CHECK on SQLite, so an app six months old keeps a state a newer server sends it.

**An unknown state reads as on and is written back unchanged.** The aggregate keeps the value it read and gives `on` for anything but `off`. A rename or a move of such a task writes the original value back, so an older app never erases a state it does not know; only turning the task replaces it.

**`task.list` gives the state as a required field, and `task.turn` takes `on` or `off`.** That contract is the one between the page and the host, which ship together in the app ([ADR-0007](0007-the-app-and-the-server-stay-compatible-until-a-floor-says-otherwise.md)), so a new output field can be required. When the archive adds a third state, it widens the enum for a page shipped with the same host; what crosses to the server is the synced column, kept by the rule above.

**The Postgres CHECK has its own migration, `0007-check-task-state`, with `acknowledged.locking`.** A `.check()` inside `addColumn` adds a validated constraint that scans `task` under a lock, which ADR-0004 rules out, and `verdikt-db/postgres-locking-change-is-acknowledged` cannot see it there. Added by `addCheckConstraint`, the rule sees the change and asks for its reason: the Postgres `task` table was never released, since no server ran these migrations yet. `not valid` then a validation was rejected: Kysely 0.29 does not write it, and the schema consistency spec refuses a constraint left `not valid`.

Rejected: a boolean, which a third state would have to replace and which SQLite stores as an `integer`; a `turned_off_at` date nothing shows; a CHECK on both sides, which the archive would have to rewrite on installed apps, where SQLite cannot change a constraint in place.
