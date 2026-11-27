---
status: accepted
---

# 0006 — One watchdog and a shared sysctl scan stop orphan processes

Coding agents start shells, servers and browsers that detach from their group and outlive whoever started them. A host that dies, even by `kill -9`, must not leave them running, and cleaning up must never kill what is not ours. On macOS we measured:

- **One watchdog per host, not one launcher per agent.** With 10 agents, a launcher each cost 620 to 710 MB and about 45 % of a core, and a launcher crash lost its session. One watchdog, a small Node process outside any terminal, costs about 14 MB, and its crash costs nothing: the host starts another with the current list. It learns that the host died from the end of a pipe, so a frozen host is not a dead one.
- **The host scans once for everyone, through `sysctl`.** Ten separate `ps` every second took 27 % of a core, one shared `ps` 2.9 %, and one shared `sysctl kern.proc.all` 0.07 %. Calling it from Node needs `koffi` and hardcoded `kinfo_proc` offsets, so a self-test runs at start and `ps` takes over if it fails. The watchdog reads with `ps` instead: it reads only once the host is gone, so the cost does not matter, and it stays free of `koffi`.
- **Only proof kills.** A process is ours through its pid and start time in the registry, its exact `VERDIKT_PROCESS_ID`, or a group holding a recorded member. A working directory never kills, because that rule killed the user's own programs in the experiments; it only logs a suspect.

The cost is a few escapes we accept: `VERDIKT_PROCESS_ID` cannot be read from Apple binaries, so one that detaches and loses its parent before any scan survives, and is logged if it stays in the worktree. macOS's responsible pid would catch more but disappears when the responsible process dies, needs a private API and a `node-pty` patch. If logs show many suspects, the way forward is a small native watchdog behind the same port.

A start time is compared to the second, so a pid reused within the second its owner started would pass for it. We accept this: macOS hands out pids in sequence up to 99,999, so that reuse takes about 100,000 starts in under a second.
