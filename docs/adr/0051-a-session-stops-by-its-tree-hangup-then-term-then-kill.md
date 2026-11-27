---
status: accepted
---

# 0051 — A session stops by its tree: hang-up, then term, then kill

Turning a session off kills its whole process tree and keeps its conversation. `claude` is a terminal program: the signal it expects when its terminal goes away is SIGHUP, and it starts tools, some of which leave its group with `setsid`. The technology choices said the steps went "on the group"; a tool that left the group escaped that signal in another product (OpenCove PR #576).

**A session's process is stopped by the reaper of [ADR-0006](0006-one-watchdog-and-a-shared-sysctl-scan-stop-orphan-processes.md), with a first step.** The reaper sends SIGHUP to the tree, waits up to 1,500 ms, then sends SIGTERM, waits the grace period, and sends SIGKILL. Each step signals the tree as the registry follows it: the groups of its recorded members, and every descendant by parent, even one in a group or session of its own; each pid's start time is checked again before each signal, so a reused pid is never hit. A tree gone after the hang-up is not signalled again.

**`ProcessService.reap` chooses the step by owner.** Only a process owned by a `session` gets the hang-up, whoever asks for the reap: turning the session off, its terminal closing, its page leaving, or its root exiting. Every other owner keeps the steps it had. Shutting the app down, the start-up cleanup and the watchdog keep theirs too, without a hang-up, so the shutdown budget does not grow; ADR-0006 is unchanged for them.

Rejected: a second tree killer for sessions, which would give two answers to which pids a kill reaches; signalling the group only, which misses what left it; a hang-up for every owner, which would make the scripts and git commands of a task slower to stop for no gain.
