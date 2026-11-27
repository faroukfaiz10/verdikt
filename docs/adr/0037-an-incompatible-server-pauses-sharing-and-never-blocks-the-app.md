---
status: accepted
---

# 0037 — An incompatible server pauses sharing and never blocks the app

This partly replaces ADR-0007, at "blocks with a single screen" in its fourth rule, at the "What the user sees" column of its table and at "The screen says so" in its last paragraph; the rest of ADR-0007 stands. The validated product spec changed this (`fe9e183`, "an incompatible server pauses sharing, not the app"): a screen that takes the whole window stops local work that never needed the server, and the user waits on an update an admin may not do for days.

**Only what needs the server stops.** While the app and the server do not go together, sharing pauses: the host still refuses every authenticated call without sending it (ADR-0034), and each surface that needs the server shows its paused state, while the sidebar, the terminals, the agents and every setting keep working on this Mac.

**A banner that stays says so.** A warning banner, with no close button, sits under the header of every screen and at the top of Settings until a check learns that the versions go together, a relaunch included. It names the version to get, links to the docs, and offers one action, getting the app or the server's update guide, beside "Check again". An unreachable server keeps its own banner and never names a version; when both hold, the compatibility banner comes first.

**The verdict has one reader per layer.** The core keeps it with the session (`ServerService`), and the page reads it through one hook, `useSharingPause()` in `apps/web/src/hooks/use-sharing-pause.ts`: no surface compares versions, so a surface a later step builds asks that hook whether sharing is paused.

The cost is that every shared surface needs a paused state of its own instead of one screen covering them all, and that a member may keep working for a long time on a Mac that shares nothing until someone updates.
