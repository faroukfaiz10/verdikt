---
status: accepted
---

# 0028 — The first-launch mark may sit in the page's `localStorage`

This partly replaces ADR-0026, at its refusal of a copy in the page's `localStorage`; the rest of ADR-0026 stands. The page must know at every opening whether the user has seen First launch, and asking the host each time would make every opening wait on a host read.

**The page keeps a first-launch mark in `localStorage`** (`apps/web/src/lib/first-launch-mark.ts`). It is a permitted exception to that refusal: it only ever goes one way, from unseen to seen, it only saves a wait on the host on later opens, where the page still reads the preferences in the background, `app.db` stays the source of truth, and it can be removed without a migration. A preference that can go both ways, such as the theme, still has no copy in the page.
