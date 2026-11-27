---
status: accepted
---

# 0046 — A task's shell belongs to its worktree and opens only after launch

A task opens a plain login shell in its worktree, where the agent will later run. It must see what `launch` prepared, receive the task's `VERDIKT_PORT`, and go away with everything else the task started.

**The page names the task, never the folder or the command.** `terminal.open` takes a `taskId`; with one, the host ignores the page's `cwd`, asks the script module for the worktree and the `VERDIKT_PORT`, and runs `"shell"` as the `SHELL` of the agent environment with `-l`, else `/bin/zsh`. A shell without a task is refused. The same door will take `claude`, so the scripts and the agent of a task always see the same folder and the same ports.

**The shell opens only once `launch` has passed, or when the worktree has no `launch.sh`.** Before that, the script module refuses with `SCRIPT.LAUNCH_NOT_PASSED`: a task whose script waits for the user's trust, runs, failed or was declined has no shell, whatever the page asks.

**The shell's process belongs to the worktree, not to the terminal.** It is recorded under the owner `{ kind: "worktree", id: taskId }`, beside `launch` and what `launch` left running, so `ScriptService.stop(taskId)` reaps all of them in one call, and the terminal, seeing its program end, closes as it does for any program that exits. Turning a task off is that one call, and nothing in the script module needs to know about terminals.

Rejected: the page passing the worktree as `cwd`, which lets a page start a program anywhere and leaves the host unable to add `VERDIKT_PORT` or to wait for `launch`; a `script.openShell` procedure, a second way to open a terminal beside the one that already hands the terminal port over; and a terminal-owned shell closed by a separate `TerminalService` call when a task stops, two services for one stop, with the script module then depending on the terminal module that already depends on it.
