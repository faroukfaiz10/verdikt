---
status: accepted
---

# 0032 — The server database sorts in C

A Postgres database sorts text by the collation it was created with. A locale collation follows the operating system's ICU or glibc tables, so an upgrade of the server's image can reorder a text index and leave it silently corrupt until it is rebuilt, and the collation cannot change once the database holds data.

**The compose file creates the database in the `C` collation** (`POSTGRES_INITDB_ARGS: --encoding=UTF8 --locale=C`), which sorts by bytes and never moves. At startup the server warns, without refusing, when the database it was given sorts otherwise. No sort meant for a person comes from SQL: the server sorts such lists itself, and the app through `Intl.Collator`.

The cost is that `order by` on a name gives byte order, so every list a person reads is sorted in code, and an operator who brings an existing database keeps its collation until they recreate it.
