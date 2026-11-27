---
status: accepted
---

# 0081 — Find counts in the reader worker and paints only the mounted rows

⌘F searches the rendered `.md`, its Source, a code file and, inside its frame, a rendered `.html`. The documents are virtualised: a 3,000-line `.md` mounts a screenful of rows, so the DOM cannot say how many matches the document holds, and the counter must stay current within one frame of a keystroke.

**The worker counts, the page paints.** The reader worker (ADR-0072) holds the text of each virtual row, folded once, under a key the page names (the kind of view and the file's fingerprint). A keystroke sends the query only; the parts go once per corpus, and again when the worker lost them. The worker answers with two `Uint32Array`s, the rows that match and their counts, so the reply is bounded by the number of rows, not by the number of matches, and no cap on results is needed. The page turns an ordinal into a row and an occurrence, scrolls to that row (`scrollToKey`, centred) and paints, with the CSS Custom Highlight API, only the rows that are mounted, never more ranges in a row than the worker counted. A mutation observer, coalesced per frame, paints again when scrolling mounts rows or colouring replaces text nodes. The client keeps the last request only: an older one resolves to nothing.

**One comparator.** `lib/find/match.ts` is the only definition of "matches": case folded without changing the length, every space or tab one space, a query trimmed with its spaces collapsed, and no match across a line break. The worker counts with it and the page paints with it, so the counter and the highlights cannot drift apart (a counter estimated from the source and recounted in the DOM did, in a neighbouring product). Block text is what the block shows, not its source: marks, an image's `alt` and Mermaid are out, the frontmatter and a callout's title are in, and a test renders every kind of block and checks that the ranges painted equal the matches counted.

**No `findInPage`.** Electron's `webContents.findInPage` would search the whole app window, not one document, cannot see rows that are not mounted, and is known to stall the main process when the page holds frames. Inside a rendered `.html` a small agent, serialised at the head of the document the page posts to the frame (ADR-0080), searches with a tree walk and the same highlight API and answers the page by message, its count and its current match; the page only trusts messages from its own frame's window. It relays Escape, so the bar closes from inside the frame.

**The state is not in the URL.** The query and the open bar live in the reader of the tab, which stays mounted, so they survive a change of tab. The design's `find` parameter belongs to the design: writing the address on every keystroke would threaten the 16 ms budget. The `find` shortcut now acts (⌘F), only the reader that is shown answers it, and Esc in the field closes the bar without leaving the full page.

Set aside: `findInPage` (see above); a worker that returns each match as a block and an occurrence (its size grows with the matches); counting in the DOM (only the mounted rows); a comparator in the worker and another in the page.
