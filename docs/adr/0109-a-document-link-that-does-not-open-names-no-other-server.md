---
status: accepted
---

# 0109 — A document link that does not open names no other server

[ADR-0107](0107-a-document-link-names-its-server-task-and-path-and-the-app-decides-who-opens-it.md) made the app refuse a document link in solo with a dialog naming the link's server, and refuse a link of another server with a dialog naming that server and mine, and a disabled ⌘K row saying the same. A refusal that names another server, or tells "another organisation" apart from "no document", tells whoever pasted a link more than the app should: that the link is well formed, that its server is not mine, which server mine is. This ADR replaces, in ADR-0107, the answers of its section "The `/d/` page checks nothing and says nothing; the app controls access" for solo and for another server. The order of the checks, the paused answer, the "No document at this link" answer and the rest of ADR-0107 stay as they are.

**A link of another server is a link to no document.** `refusalOf` still tells it apart, as `{ kind: "other-organisation" }`, but carries neither its host nor mine. A followed link answers it with the toast of a missing document, "No document at this link", with no dialog. ⌘K does not treat it as a Verdikt link at all: `useDocLinkTarget` gives no target, and the menu searches the pasted text like any other query, so it shows "No results". Deciding still reads only local data: the connection the app already holds.

**Solo says solo, and nothing about the link.** A followed link in solo shows a toast, "Verdikt is in solo mode", "Connect to an organization to open links", whose action "Open Settings" leads to Settings › Organization. ⌘K shows the same words on its disabled row. Neither names the link's server.

**The refusal dialog goes.** With no answer left that needs a dialog, `LinkRefusedDialog`, its container in the root route and the `use-link-refusal` store are removed; the answers are toasts, like the paused and missing ones.

Set aside: keeping a dialog for solo, which the toast's action already covers in one step; keeping a ⌘K row for another server's link with neutral words, which would still tell that the text is a Verdikt link of a server that is not mine.
