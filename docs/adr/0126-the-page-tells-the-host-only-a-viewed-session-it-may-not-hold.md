---
status: accepted
---

# 0126 — The page tells the host only a viewed session it may not hold

[ADR-0054](0054-the-host-holds-each-session-status-and-the-viewed-session.md) has the page tell the host which session it shows, and none once it leaves, and has the first batch of `session.watchStatuses` make the page tell it again. Telling it again sent `session.view` with no session each time the stream opened on a page that showed none, although the host already held none: it starts with none and forgets the viewed session when the page goes. And the session feeds lived in the layout of the task pages, so Settings, a sibling of that layout, closed them: the host kept the session last shown, a reply that ended while Settings showed was read as seen, and quitting from Settings with an agent working quit without asking. This ADR replaces how ADR-0054's first batch tells the viewed session again; the rest of ADR-0054 stands.

**The page tells the host no session only when the host may hold one.** The page keeps what the host holds as far as it knows: no session when it starts, the session of the last `session.view` the host answered, and unknown while a `session.view` is on its way or after one failed. The first batch tells a viewed session again, since a host started again forgot it, and tells no session only when the host may hold one; so does a page that leaves its session.

**The session feeds stay open while Settings shows.** The root layout mounts the session statuses, the session titles, the task readings and the quit question while the task pages or Settings show, so leaving for Settings tells the host no session, a reply that ends there reads Unread, and coming back opens no stream again.

Rejected: waiting in the tests for the first batch, which keeps the needless call; telling the host at the page's start without waiting for the stream, which ADR-0054 refuses since the stream says the host is there; skipping no session whenever the page shows none, which a failed or late `session.view` would leave wrong; and moving Settings under the layout of the task pages, which would mount the sidebar and the shell behind it.
