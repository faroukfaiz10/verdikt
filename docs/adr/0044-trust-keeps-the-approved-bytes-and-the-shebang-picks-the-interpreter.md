---
status: accepted
---

# 0044 — Trust keeps the bytes approved, up to twenty versions a script, and their shebang picks the interpreter

A repo's `.verdikt/launch.sh` runs on this Mac with the user's rights, so Verdikt asks before it runs a script it has not run, and again when the script changes. The technology choices keep a fingerprint of each approved script per git root, checked again before each run, and let only the trust service make a `TrustedWorkspace`.

**The trust module keeps each approved version: its root, its script, the SHA-256 of its bytes and the bytes themselves**, so that the next question can show what changed. Bytes already approved never ask again, for any task of the repo; a script keeps its twenty most recently approved versions, so tasks on branches with different scripts do not ask at each switch, and the question for a changed script compares with the last version approved. The root is the repo's root as git prints it with `--path-format=absolute`, already canonical, so a repo added through a symbolic link keeps the trust of its real folder. Revoking withdraws every version approved under the root.

**What runs is what was read and approved.** The script is read in the task's worktree, never in the main checkout, as a regular file of at most 256 KiB in UTF-8; it is read again when the user answers, and a fingerprint other than the one shown asks again. `TrustedWorkspaceVO` lives in the trust module's domain and its service exports only its type, so no other module can make one, and the runner of the script module takes one to start anything.

**The interpreter is the one the approved bytes' shebang names, else `/bin/sh`**, started in the worktree on `.verdikt/launch.sh`, so a script committed without its executable bit runs, and a script that `cd`s from `$0` finds its folder. The process gets the agent environment and `VERDIKT_PORT`, no PTY and no stdin, and what it leaves running stays on record under the task's worktree.

Rejected: one version per script, the strictest reading of "asks again as soon as the script changes", which asks again for bytes the user already approved each time two tasks alternate; a fingerprint without the content, which cannot show a diff; running a private copy of the approved bytes, which changes `$0`; and requiring the executable bit, which fails every task of a repo whose script was committed without it.
