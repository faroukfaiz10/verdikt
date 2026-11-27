---
status: superseded by ADR-0023
---

# 0019 — A business module is generated, and talks to another through its service or its events

Lint rules held the layout of a core module, not the way it is written, so each module written by hand drifted a little, and an agent filled the gaps with what it knew from elsewhere: Prisma, dates that are never null, JSON stored raw. The modules of an earlier project, written without a generator, each grew their own repository, their own mapper shape and their own test setup. Two modules of Verdikt had no stated way to talk either, and nothing tied the relationships of `GLOSSARY-MAP.md` to the imports.

**A `gen:module <name>` script writes every new business module**, as Nest schematics and Nx generators do, from templates, since removed, that pass every guard of the repo. It refuses a name already taken and never rewrites a module. One run gives:

- in `packages/core/src/modules/<name>/`: the aggregate, a value object, a domain event, the tables file and its `<NAME>_DB` token (ADR-0017), the repository port, the repository that opens one transaction per write (ADR-0018), an in-memory repository the specs use, the mapper and its response DTO, a create command and a get query with their handlers, the service the module exports, specs for each, and a `GLOSSARY.md` whose TODOs the author writes;
- in `packages/db`: a synced table type, its two migrations, and its place in `SyncedDatabase`;
- in `packages/sdk` and `packages/host`: the contract, its procedures in the host router and their mapper (ADR-0015), and the module mounted in `HostModule`;
- in `GLOSSARY-MAP.md`: the context and its `Database → <Name>` relationship.

Its conventions are the ones a module takes: absence is `null`, in props, rows and answers; dates cross the contract as ISO text; a repository sees one type per column; a nullable answer is mapped by a host mapper that answers `null` first, then one object literal. The table is synced, since most business data is, so its rows carry `org_id` and `owner`; until a module says who the user is and which organisation they are in, the create command takes them from its input. CI generates throwaway modules in a temporary git worktree, checks that only their TODOs fail `pnpm lint:glossary`, writes them and runs the full check (lint, typecheck, tests and build), so a rule or a convention that changes without its template fails there. Writing the first module showed seams the generator now relies on: `database/` holds a `<name>.in-memory.repository.ts` and accepts repository specs, `domain/` holds `*.event.ts`, the host's router rule finds a two-word module's mapper under its kebab-case name, and the SDK's specs serve only the contracts they test.

**A module talks to another in one of two ways.** It calls the service the other exports when it needs an answer to continue, as the terminal asks `PtyService` for a PTY. It publishes a domain event on the `EventBus` of `@nestjs/cqrs` when it announces a fact that others react to without it knowing them; the event is a class in a `*.event.ts` of the publisher, already part of its public surface (ADR-0016), and the module that reacts imports it and declares an `@EventsHandler`. Two modules never send each other commands or queries, which belong to the bus the host and the server drive (ADR-0015). Either way the dependency is a bullet of `GLOSSARY-MAP.md`, from the module imported to the one that imports it, and `pnpm lint:glossary` fails when a module imports another without its bullet, or a bullet has no import behind it.

**Every port a real adapter implements has a fake.** `verdikt-hexagonal/real-adapter-has-a-fake` holds each real adapter of `adapters/<capability>/` to a `fake-*` or `in-memory-*` adapter of the same folder that implements the same port, and a spec boots the host with `VERDIKT_HOST_ADAPTERS=fake` and fails if any provider it built is a real adapter. The pino logger is the one exception: the host picks it with `CoreLoggingModule.forPino` whatever the mode, and the e2e suites read what it writes.

The cost is a generator to keep in step with every rule, which the CI job enforces, an in-memory repository per module beside the real one, both run by the same repository spec, and a create command that takes `orgId` and `owner` from the page for now.
