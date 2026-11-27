---
status: accepted
---

# 0045 — A task claims the lowest free port range, without probing, and keeps it

Two tasks of one repo run the same `launch.sh`, so each needs ports of its own: the technology choices give each task a range of 10 ports, assigned by the host, stable and kept in the database, passed as `VERDIKT_PORT`.

**A task's range is the lowest free base from 4300 to 32750, by steps of 10**, below the ephemeral ports macOS and Linux hand out. The port module reads the bases taken, picks the lowest free one and inserts it in one transaction, with a `UNIQUE` base as the last guard, so two tasks claimed at the same instant never share a range. The range is stored per task and the same one comes back at every claim, so a server a script left running keeps its port across runs. It is claimed only right before something of the task runs: a task whose script waits for the user's trust, or was declined, holds no range. When every base is taken, the claim fails with `PORT.NONE_FREE`.

**No port is probed.** Whether another application listens on a port says nothing of what it will do in a minute, and a probe costs a socket per port at each claim; the trade-off is that a range may collide with a program outside Verdikt, which the script then reports as its own failure.

**No range is released yet.** A range outlives its task, and 2,846 ranges leave room for that until archiving releases them; what turning a task off does with its range is decided in ADR-0049.

Rejected: probing each port before handing it out, which races with the program that takes it next and still misses ports opened later; a random base, which makes collisions between tasks possible and the port of a task unpredictable; and ports chosen by the script itself, which every repo would have to write again.
