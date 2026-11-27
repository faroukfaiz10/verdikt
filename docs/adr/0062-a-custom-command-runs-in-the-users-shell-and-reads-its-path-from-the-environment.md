---
status: accepted
---

# 0062 — A custom command runs in the user's shell and reads its path from the environment

A custom command of the Open in list is one line the user writes, such as `cd {path} && lazygit` or `tmux new-window -c {path}`, and the validated screen says "The command runs in your login shell". `{path}` stands for the task's worktree, or for a file a terminal link names: text Verdikt does not control.

**Decision: the command runs as `<shell> -c <text>`, and the path reaches it through `VERDIKT_OPEN_PATH`, never through the text.**

- The shell is the one a task's terminal opens, the `SHELL` of the agent environment, without `-l`: `ProcessService` already gives it the login shell's environment read once ([ADR-0008](0008-agents-get-the-login-shells-whole-environment-from-a-background-read.md)), and `-l` would read the user's profile again at every ⌘ O. `&&`, `|`, `$VAR` and `~` work.
- `OpenInLaunchDomainService` turns each `{path}` into a read of the variable that stays one word whatever its quoting: `"$VERDIKT_OPEN_PATH"` outside quotes, `$VERDIKT_OPEN_PATH` inside double quotes, `'"$VERDIKT_OPEN_PATH"'` inside single quotes. `--folder={path}` stays one argument. A file named `a$(rm -rf ~).md` is never read as shell text.
- The page sends an item's id, never a command line: the host finds the command in the stored list.
- A shell that exits with 127 within the second reads as a program not found (`OPEN_IN.APP_MISSING`), another non-zero code as `OPEN_IN.COMMAND_FAILED`. A command that relies on an alias or a function of the user's `.zshrc` exits with 127 too, since the shell is neither interactive nor a login one.

The path is the security boundary, since a terminal link names any text and the contract carries no free path ([ADR-0041](0041-the-host-asks-the-main-process-for-a-folder.md)): `openIn.openFile` opens a file only when its real path, once symbolic links are resolved, is a file under the real path of the task's worktree, and answers `not-found` otherwise, before anything runs.

Rejected: splitting the command into words and running it without a shell, which breaks `&&`, `|` and `$VAR` and contradicts the screen; passing the path as a positional argument, which fish reads as `$argv[1]` and not `$1`; quoting the path into the text, which needs an escaping rule per shell where a mistake is an injection.
