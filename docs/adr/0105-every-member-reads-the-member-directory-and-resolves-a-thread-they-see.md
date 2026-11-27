---
status: accepted
---

# 0105 — Every member reads the member directory and resolves a thread they see

A Mac shows the comments of the other members of its organisation, and a member resolves a thread whoever opened it. Two things stood in the way: the names of the members sat behind `members.list`, which needs `member:list` and so only an owner or an admin has, with their emails and roles; and the server refused to write a `comment_thread` row the caller does not own, so resolving another member's thread came back `NOT_OWNER` and left the Mac out of step.

**A member directory any member reads.** The contract gains `members.directory` (`GET /members/directory`, access `member`), which answers the id and name of every member of the organisation, ordered by name, and nothing else: emails and roles stay behind `members.list`. A server runs one organisation, so the route reads every account it has. The contract only grows (ADR-0007).

**The Mac keeps it.** The `server` module claims a host table `member_directory` (STRICT, one row per organisation and member, with a `listed` flag). `MemberDirectoryService` asks the server once at the first connection of a launch, after a refresh that got no answer at the next change of the link, and again when `ServerService.learnMembers` is handed an owner it does not know, at most once per owner and per launch once the server has answered: an owner asked while the server could not be reached is asked again. A member the server no longer lists stays with `listed = 0` and keeps their name, so the comments they wrote still name them. Nothing polls (ADR-0097, ADR-0098), and a refresh that fails is logged and never thrown. Other modules read it through `ServerService.memberNames()` and `members()`, since a module exports only its own service; the comment mapper names another member's comment after it, and "Unknown" an author it does not know.

**A mutation to resolve a thread.** `commentThread.resolve` (`{ id, resolvedAt, updatedAt }`) sets `resolved_at`, `resolved_by` (the caller, or null when it reopens) and `updated_at` of a live thread the caller sees: their own, or one shared with the organisation. Any other thread, private to someone else, of another organisation or deleted, is refused with the code of a row the caller cannot see, `SYNC.PARENT_NOT_FOUND`, and no new code. The row gets the next sequence number, so every member pulls it back, and a replay of the same mutation changes nothing (ADR-0094). `commentThread.save` keeps its owner rule: only the owner rewrites the anchor, the body or the visibility.

Set aside: opening `members.list` to every member with the emails left out, one route that answers two shapes by role; a `resolved_by` written by `commentThread.save` from any member, which would let anyone rewrite the anchor of a thread they do not own; reading the names on each display from the server, a network wait in front of every comment list.
