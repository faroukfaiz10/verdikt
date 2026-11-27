---
status: accepted
---

# 0074 — The panel's tabs live in the URL and belong to one task

The right panel opens a task's files in tabs. The tabs must follow the user from one session of the task to another and to its task view, close when the user goes to another task, come back after Settings, survive a reload, and keep for each tab where it was read; the task's routes are siblings under the pathless `/_app` layout, so nothing between them owns the panel, and the readers of [ADR-0072](0072-the-md-reader-parses-in-one-dedicated-worker-and-sanitises-each-block-as-it-mounts.md) must not be unmounted when the user switches tabs.

**The URL is the only source of the tabs, a guard ties them to one task, and hidden readers stay mounted.** `/_app` validates the panel's search keys and retains them on every route below it, so the existing links need no change. A `beforeLoad` guard on `/_app` remembers which task owns the panel: arriving at another task drops the keys before anything renders, and coming back from Settings to the owning task gives them back. Each open tab keeps its reader mounted, hidden by React's `<Activity>`, so a tab shows again at the place it was read without a new parse.

Set aside: a store per task mirrored into the URL (two sources to reconcile on every navigation and every step back); a parent route `tasks/$taskId` for the guard (`/_app` already has a `beforeLoad`, and it costs the initial bundle less); passing the search in every link (eight sources of navigation in three features, and the next one would forget); remounting a reader on each switch (the source and the code would start again from the top).
