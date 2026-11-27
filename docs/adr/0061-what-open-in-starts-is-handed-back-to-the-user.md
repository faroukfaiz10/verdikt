---
status: accepted
---

# 0061 — What Open in starts is handed back to the user

Open in starts an app, Finder or a custom command on a task's worktree or file. Everything the host starts goes through `ProcessService`, which reaps the whole tree on every way out, the host's own quit included ([ADR-0050](0050-an-intent-is-written-before-every-spawn-in-an-absolute-cwd-that-exists.md), `CODING_STANDARDS.md`). For an editor the user asked for, that rule is the bug: an editor that `code -n {path}` starts as a descendant, or that a command is itself, closes when Verdikt quits, and `open` passes the process marker on to the app it starts, which the reaper would find.

**Decision: the process module gets one door out, `ProcessService.release(id)`, for the `open-in` owner only.** An Open in launch is started like any process, with `afterExit: "keep"`, waited on for one second at most to read how it went, then released. Releasing drops the tree from the records, writes the registry and sends the watchdog the list without it, and never signals anything. From then on neither `stopAll`, nor the exit of its root, nor the watchdog, nor the next start touches it: the start-up cleanup only follows the ids the registry still lists, so the stale `VERDIKT_PROCESS_ID` the app and its children keep in their environment kills nothing. `release` refuses any other owner with `GENERIC.ARGUMENT_INVALID`, so a session or a script can never be let go.

The limits we accept:

- During its second on record, the launch is owned like any process: quitting Verdikt then, or a reap already under way (`stopAll` started, a timeout passed), still stops it. `release` then changes nothing and answers `false`: the reap goes on, and the tree stays recorded, in the records and the registry, until the reap ends, so a tree it cannot confirm gone is still listed for the next start-up cleanup.
- A released orphan whose working directory sits under the one of another tracked tree may be logged as "orphan process suspected"; it is never signalled.
- A launch that fails after its second is not seen: a command that keeps running counts as opened.

Rejected: `afterExit: "keep"` alone, which leaves the tree to `stopAll`; the default `afterExit: "reap"`, which kills what the command started as soon as it exits; an `afterExit: "release"` value, which lets go only once the root exits and so never releases an editor that is the root itself; starting the launch outside the process module, which would leave a window with no intent and no owner.
