---
status: accepted
---

# 0099 — Coming back before the first upload finished walks it again from where it began

[ADR-0097](0097-the-sync-engine-runs-only-on-triggers-and-numbers-only-on-an-answer.md) has the first upload resume at its saved position after a quit or a failure, and start at `detached_at` when this Mac comes back to the same organisation. It does not say what happens when Disconnect cuts a first upload short. Resuming at the saved position then loses what changed in solo: the outboxes are closed, so nothing queued those writes, and a task changed in solo sits behind a walk already among the threads or comments. This ADR replaces the sentence "Back to the same organisation, the walk starts at `detached_at`" of ADR-0097's section "The first upload goes before the outbox". The rest of ADR-0097 stands.

**After a detach, the walk starts over.** Back to the same organisation, the first upload starts again at the tasks, from the earlier of two bounds: where the unfinished upload began, or `detached_at` when the last upload had finished. A first upload that began from nothing starts from nothing again. A quit or a failure while attached still resumes at the saved position. The count of tasks to send is taken anew once restamped.

Set aside: resuming at the saved position, which loses the writes made in solo behind it; walking only the phases before the saved one from `detached_at`, which saves resending some rows at the cost of a second position to keep. Sending a row again only writes the same row over itself on the server, and its echo changes nothing on this Mac (ADR-0098).
