---
status: accepted
---

# 0089 — An archive is a state and a date, read by one procedure

A task or a session the user archives leaves the sidebar and waits on the Archived page until it is restored. [ADR-0048](0048-a-task-state-is-a-synced-text-column-checked-on-postgres-only.md) planned a third task state for it, but Postgres still refused it and the local `session` table only takes `on` and `off`. The page sorts by the date of the archive, the command menu searches the archives only once the user types, and the live lists must not pay for rows they never show. This ADR fixes how an archive is stored and read.

**An archived task holds `state = 'archived'`, plus the synced, nullable `archived_at` and `archived_documents`.** SQLite `0020-add-task-archive` and Postgres `0009-add-task-archive` add both columns; `archived_documents` is the count of documents the task had when it was archived, null until the documents can be counted. Restoring a task sets it `off` and clears both columns: the state it had before is not kept, since restoring asks the user to turn it on again.

**The domain keeps `TaskState` as `on | off`.** `TaskAggregate` reads an archive by `archivedAt` and `isArchived()`; its `state` getter gives `off` for an archive, and `turn` refuses an archived task, so the `script` and `document` modules and the `task.turn` contract stay as they are. An older app reads `'archived'` as an unknown state, as ADR-0048 planned.

**The Postgres CHECK is widened to `on`, `off` and `archived` in one migration, `0010-widen-task-state-check`.** It drops `task_state_check` and adds it again, acknowledged for the same reason as `0007-check-task-state`: the Postgres `task` table was never released.

**An archived session holds a date only, the local `archived_at`, and its `state` stays `on` or `off`.** SQLite cannot change the `session` CHECK without rebuilding the table, and FEATURES gives a session two states. `SessionAggregate.turn("on")` is refused while it is archived.

**The live lists leave the archives out in the host.** `TaskRepository.findAll` and `SessionRepository.findByTasks` filter them, so `task.list`, the moves and the positions never see them; `findEveryByTasks` reads every session of a task, to count the sessions of an archived one. A task id stays unique across the archives: `CreateTaskCommandHandler` checks it with `getById`.

**The archives are read apart, on demand, by one procedure without input.** `task.archived` gives `{ tasks, sessions }`, each sorted by the date of the archive, the latest first, with no pagination and dates in ISO. It lists the archived sessions of live tasks only; the sessions of an archived task count in its `sessionCount`. Nothing streams it: the list is read once, the first time the page opens, and stays in cache; the mutations that archive and restore a task or a session invalidate it.

**The fuzzy matcher of the command menu, `match.ts`, moves to `apps/web/src/lib/` and is shared** with the Archived page, which filters its rows with it and keeps them in their order by date.

Set aside: a date alone for a task, with no third state, which contradicts ADR-0048 and FEATURES; a boolean `archived`, which cannot sort; a third session state, which SQLite cannot add to an installed app's CHECK in place; filtering in the page, which would send every archive with every `task.list`; a count of sessions in the repository, which `verdikt-persistence/no-non-entity-repository-return` refuses, so `SessionService.countsFor` counts the aggregates.
