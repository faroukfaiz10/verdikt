---
status: accepted
---

# 0027 — Claude Code is found by its file, and never by `claude auth status`

The page must know whether Claude Code is installed, to grey out what needs it and to show the First launch screen, without slowing the window and without side effects. Agents run whatever `claude` the agent environment's PATH leads to (ADR-0008), so that is what the answer must describe.

**Found means an executable `claude` file in the agent environment's PATH.** The `claude-code` module walks the PATH folder by folder and takes the first executable `claude` file, with no process started. The version is a detail: `claude --version` runs once the file is found, through `ProcessService`, and an installation whose command fails, prints no version or does not answer in time is still found, shown with its path alone. There is no fourth state such as "found but broken": a slow or failing `--version` taken for "not installed" sends people to reinstall a working Claude, which other products did.

**The search answers within 2 s and keeps nothing.** When the first walk finds nothing while the login shell is still being read, it waits for that read, within the same 2 s, and walks the shell's PATH. Nothing runs when the host starts and nothing is kept in the host: each `claudeCode.find` walks the disk again, so a Claude installed while Verdikt runs is seen at the next "Check again". The page asks in the background and keeps the answer.

**`claude auth status` is not part of the search.** It writes `~/.claude.json`, takes a lock, may refresh the sign-in token over the network, and recent versions of Claude Code fixed sign-outs it caused; no screen shows its answer. A search that runs at every opening must have no side effects, so whether the user is signed in is left to the first real session.
