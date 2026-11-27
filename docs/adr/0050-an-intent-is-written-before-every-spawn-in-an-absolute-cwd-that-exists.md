---
status: accepted
---

# 0050 — An intent is written before every spawn, in an absolute cwd that exists

Agent sessions start `claude` in a task's worktree, and `claude` starts tools that outlive it. Until now `ProcessService` wrote a process to its registry only once the process ran and its start time was read: a host killed between the `spawn` and that write left a process nothing on record could prove ours, so neither the watchdog nor the next start stopped it ([ADR-0006](0006-one-watchdog-and-a-shared-sysctl-scan-stop-orphan-processes.md)). And the folder a process started in was whatever string its caller gave.

**One decision: what a launch secures before any spawn.** The spawn is the unsafe window of a launch: a process may exist before anything proves it ours, in a folder no one checked. `ProcessService` closes that window for every start, a short git command included, so there is one path and one proof. Before it spawns, it holds two things, and spawns nothing without both: a place the process can run in, and a trace on disk that proves the process ours.

- **The place: an absolute directory that exists.** Any other `cwd` is refused with `PROCESS.CWD_INVALID` before anything is written or started, and the `terminal.open` contract takes only an absolute path or none. A relative path would resolve against the host's own folder, and a missing one fails late, inside the spawn.
- **The trace: an intent.** `ProcessService` draws the process's id, writes `{ id, owner, cwd }` to the registry's `intents` list, then spawns with that id as `VERDIKT_PROCESS_ID`. If that write fails, the launch fails and nothing is spawned. Once the start time is read, the intent gives way to the process on record in one step, so the owner is never off record in between. A spawn that fails withdraws the intent; a process whose start time cannot be read is killed, and its intent is withdrawn only once the kill is sent or the process is gone, otherwise it stays for the next start. A registry written before the list existed reads as one with no intent.

At the next start, a live process whose exact `VERDIKT_PROCESS_ID` names an intent, and whose working directory is not `/`, is proven ours: the one whose parent is not itself marked becomes the root of a tree, the others its members, and the tree is reaped like any process left on record. A marker no intent or process names still kills nothing.

The limit we accept: an intent has no pid, so the watchdog, which only knows trees by their pids, does not see a process born during the window. If the host and the watchdog die in that window, the process lives until the next start of the host, which finds it by its marker; one that cannot be read, such as an Apple binary that detached at once, escapes as ADR-0006 already accepts. The intent costs one more synchronous write of the registry per start.

Rejected: writing the intent only for sessions, which leaves git commands and scripts with the window; giving the intent to the watchdog, which would need the watchdog to scan for markers, a cost it avoids by design; resolving a relative `cwd` against the home folder, which hides a caller's mistake.
