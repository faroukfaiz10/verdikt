---
status: accepted
---

# 0043 — A stream pairs a snapshot with a `watch…` procedure, pulled by a cursor and with no queue per client

The page shows the log of a task's `launch.sh` while it runs. ADR-0015 lets a procedure named `watch…` return the stream of a service the context carries, and pairs it with a query for the starting state, but no stream existed yet.

**`script.get` answers the snapshot, and `script.watchRun({ taskId, script, after })` what changed after a cursor.** Each line of a log carries its number `n`; the snapshot ends with `next`, the number of the next line, and the page asks for what follows it. The stream yields the run's state when it changes and the lines after the cursor, and ends by itself once the run is neither starting nor running, with how it ended. oRPC carries it as an `eventIterator` on the page's message port, like any other call. `HostContext` carries `ScriptService`, and the router's procedure is the one call `context.scripts.watchRun(input)`.

**The host keeps one bounded buffer per run, and each watcher only a cursor.** A run in flight keeps its last 5,000 lines and at most 1 MiB of text; older lines are dropped and counted. A watcher reads what follows its cursor when the run wakes it, so a slow page costs no queue and no copy, and only the end of a run writes to the database. The page writes each change into the cache of `script.get`, keeps as many lines as the host, and reads the snapshot again when its stream breaks; a reconnected host makes it read everything again (ADR-0020).

**A stream the page drops is let go at the run's next wake.** The router's handler passes `input` alone, not the signal of the call, which [ADR-0054](0054-the-host-holds-each-session-status-and-the-viewed-session.md) since lets a stream take, so a generator waiting for a run to wake learns it is no longer read only when that run writes or ends. A run that writes nothing and never ends keeps one suspended generator per page that left it, until it ends. We accept it: the generator holds a cursor and no data, and the product still has to decide what stops a launch that never ends.

Rejected: reading `script.get` again every few hundred milliseconds, a timer that sends the whole log each time; a message port per log, as the terminal has (ADR-0009), a second channel outside the contract for text oRPC already carries; and `experimental_streamedOptions` of `@orpc/tanstack-query`, an experimental API that models a list of chunks, not a snapshot and its changes.
