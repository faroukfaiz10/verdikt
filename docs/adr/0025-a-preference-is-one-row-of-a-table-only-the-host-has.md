---
status: accepted
---

# 0025 — A preference is one row of a table only the host has, and its module runs in the host alone

The first preference, the theme, needs a home in `app.db`. The technology choices ask for one zod list of preferences with their defaults, only what differs from a default written, and an unreadable value left in place and reported. ADR-0017 left open where a module runs once a table exists in the host's database alone.

**One row per preference.** The table `preference` of `packages/db/src/sqlite/tables/` has `name` as its primary key, `value` as text holding a `versionedJson` envelope, and `created_at` and `updated_at`. The catalogue in `domain/preference/preference.catalog.ts` of the `preference` module is the one list: each name has its schema, its codec and its default. Setting a preference to its default deletes its row, a real delete since soft deletes concern synced tables alone (ADR-0003). A read that finds no row answers the default; a value the codec cannot read is logged by its name, never its value, answered with the default, and its row is neither rewritten nor deleted. A row whose name the catalogue does not know is ignored and left. The catalogue also holds the stored shape of a preference a downstream module owns, such as `openIn` for the `open-in` module, which writes it through `PreferenceService`: changing that shape adds a version to its `versionedJson` codec, with the upgrade of the stored value. A single JSON blob was set aside, because one unreadable value would take every other preference with it and writing only what differs would become a diff; a column per preference was set aside, because every new preference would need a migration.

**A module that claims a table only the host has is mounted by the host alone.** `ModuleTables` is built on both databases, so the compiler cannot stop the server from mounting such a module: `packages/host` imports `CorePreferenceModule` and `apps/server` never does. Its repository spec runs on the real `sqliteMigrations` and only on SQLite, skipped with its reason in its title under `VERDIKT_TEST_DATABASE=postgres`, since the table never exists on Postgres. No lint holds the first rule yet; one that refuses a server import of a module claiming a host-only table is the guard to add.

This answers the question ADR-0017 left open, which stays accepted otherwise.
