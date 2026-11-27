---
status: accepted
---

# 0001 — Record architecture decisions

Verdikt keeps its hard-to-reverse decisions as numbered ADRs in `docs/adr/`, so a later reader, human or agent, can find why the code is the way it is instead of guessing or undoing it. An ADR is written when a choice is hard to reverse, surprising without its context, and the result of a real trade-off; the format and the numbering are in `docs/agents/domain.md` and checked by `pnpm lint:adr`. An accepted ADR's decision is never edited: a new ADR replaces it; a fact it states that has gone stale is corrected in place.
