---
status: accepted
---

# 0023 — A business module is written by hand, and talks to another through its service or its events

This replaces ADR-0019. The `gen:module` script wrote every new business module from templates, but 2,000 lines of templates and a CI job that ran the full check on throwaway modules had to follow every rule of the repo, for one business module so far. The lint rules now hold most of what the generator gave: a fake beside each real adapter, a glossary for each business module, a listed migration, a contract mounted in the host, a host route that maps its answer, and a `GLOSSARY-MAP.md` that matches the imports. The typecheck and the tests catch the rest.

**A new business module is written by hand**, modelled on `terminal` and on `packages/core/src/test-utils/note/`, which shows a synced table from its migrations to its repository. Its conventions stay those ADR-0019 listed: absence is `null`, in props, rows and answers; dates cross the contract as ISO text; a repository sees one type per column; a nullable answer is mapped by a host mapper that answers `null` first, then one object literal.

**A module talks to another in one of two ways.** It calls the service the other exports when it needs an answer to continue, as the terminal asks `PtyService` for a PTY. It publishes a domain event on the `EventBus` of `@nestjs/cqrs` when it announces a fact that others react to without it knowing them; the event is a class in a `*.event.ts` of the publisher, already part of its public surface (ADR-0016), and the module that reacts imports it and declares an `@EventsHandler`. Two modules never send each other commands or queries, which belong to the bus the host and the server drive (ADR-0015). Either way the dependency is a bullet of `GLOSSARY-MAP.md`, from the module imported to the one that imports it, and `pnpm lint:glossary` fails when a module imports another without its bullet, or a bullet has no import behind it.

**Every port a real adapter implements has a fake.** `verdikt-hexagonal/real-adapter-has-a-fake` holds each real adapter of `adapters/<capability>/` to a `fake-*` or `in-memory-*` adapter of the same folder that implements the same port, and a spec boots the host with `VERDIKT_HOST_ADAPTERS=fake` and fails if any provider it built is a real adapter. The pino logger is the one exception: the host picks it with `CoreLoggingModule.forPino` whatever the mode, and the e2e suites read what it writes.

The cost is that nothing checks a module is complete when nothing breaks without a piece, such as a handler without a spec.
