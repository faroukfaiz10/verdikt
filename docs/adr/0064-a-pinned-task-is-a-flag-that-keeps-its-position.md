---
status: accepted
---

# 0064 — A pinned task is a flag that keeps its position

The sidebar lists the pinned tasks, then the others, each section in a manual order. Pinning is the user's choice about the task, so, like its state ([ADR-0048](0048-a-task-state-is-a-synced-text-column-checked-on-postgres-only.md)), it lives on the task and syncs with it.

**`task.pinned` is a boolean column of the synced `task` table, false by default.** SQLite `0016-add-task-pinned` adds it as an `integer` 0 or 1 and Postgres `0008-add-task-pinned` as a `boolean`, since a strict SQLite table has no boolean type ([ADR-0003](0003-synced-rows-have-app-minted-ids-and-soft-deletes.md) lists the portable ones); `ColumnConversionPlugin` turns the integer into a boolean on read and back on write. `PinTaskCommand` and `UnpinTaskCommand` set it through the task list; pinning a task already pinned writes nothing.

**Pinning or unpinning changes the flag alone, never the position.** The positions form one order across both sections, which the page cuts in two by the flag, so a pinned task takes the place its position gives it among the pinned ones, and an unpinned task goes back where it stood among the others. A move inside a section therefore places a task between the nearest tasks of its own section on each side, past any task of the other section that stands between them; a new task still lands above every task, at the top of the other tasks.

We accept that a task pinned long after it was made lands low in the pinned section, until the user drags it up.

Rejected: a table only the host keeps, or a preference, which would not follow the task when it syncs; placing a newly pinned task at the top or at the bottom of the pinned section, which would need a new position on every pin, and would not give an unpinned task its place back.
