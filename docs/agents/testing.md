# Tests and checks

The CI is the truth. The git hooks run a fast subset of it, and every command the CI runs also runs on your machine, the same way. Nothing needs installing beyond `pnpm install`: it installs the hooks.

| Level      | When        | What runs                                                                                          |
| ---------- | ----------- | -------------------------------------------------------------------------------------------------- |
| pre-commit | each commit | oxfmt, oxlint and `pnpm lint:personal-info` on the staged files                                    |
| pre-push   | each push   | `pnpm check`: the whole lint, the typecheck and the unit tests, cached by turbo; no Docker, no e2e |
| CI on a PR | each push   | `pnpm check:ci`                                                                                    |

## Commands

| Command                 | What it runs                                                                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`            | what the push hook runs: `pnpm lint`, `pnpm typecheck` and `pnpm test`                                                                                                      |
| `pnpm check:ci`         | what the CI runs, on your machine: `pnpm check`, `pnpm test:integration`, `pnpm test:compose`, then the build                                                               |
| `pnpm test`             | the unit tests of every package, with Node alone; turbo goes on past a red package and lists every failure                                                                  |
| `pnpm test:integration` | the tests that start a container through Docker: Postgres, and `oasdiff` for the OpenAPI compatibility guard; one package at a time                                         |
| `pnpm test:compose`     | builds the server's image and starts the root `docker-compose.yml` under a project name of its own                                                                          |
| `pnpm perf`             | the time budgets, apart from every gate: the host's boot, the built server's boot on Postgres (needs Docker), and the timed specs of each package; optional on your machine |
| `pnpm lint:touched`     | formats and lints the files you staged, changed or created, as the pre-commit hook will                                                                                     |

## Unit or integration

A spec that needs nothing but Node is a unit test, and runs in `pnpm test`. A spec that starts a container is an integration test: the package's `vitest.config.ts` lists it under `integration` in `testSuites()` (`scripts/test-env/vitest-options.mts`), which keeps it out of the `unit` project that `pnpm test` runs. Today that is `apps/server/test/*.e2e.spec.ts`, three Postgres specs of `apps/server/src` and three of `packages/core`, and the OpenAPI compatibility guard of `packages/server-contract`. `packages/core` also runs its repository specs on Postgres there, with `VERDIKT_TEST_DATABASE=postgres` (ADR-0017). Any Docker runtime works; `scripts/test-env/isolated-env.mts` finds its socket. It also drops `TESTCONTAINERS_RYUK_DISABLED`: Ryuk, the reaper of Testcontainers, removes the containers of a run that was killed. `pnpm test:compose` names its compose project and its image after the run, and removes both at the end, red or green.

## Time budgets

A test whose verdict depends on how loaded the machine is never gates a commit, a push or a pull request (ADR-0115). It lives in `pnpm perf`: a spec named `*.perf.spec.ts`, listed under `perf` in `testSuites()`, or a script a package runs as its `perf`. A behaviour spec asserts no upper bound of wall time: when it must prove that something does not wait, it gives that wait a limit longer than the test's own timeout, or checks a state that only an early answer leaves. A lower bound, such as "waits at least the grace period", stays, since load only makes it hold more surely. A wait for a state, such as a `findBy` or a `waitFor` of Testing Library, a `vi.waitFor` or an `expect.poll`, has no limit of its own shorter than the test's timeout: `apps/web/vitest.setup.ts` sets Testing Library's longer, and `scripts/test-env/` sets Vitest's longer in every package, so the test's timeout is the one guard against a hang and a spec passes no limit of its own to such a wait. `apps/web/vitest.setup.ts` also lets a toast finish leaving before it unmounts the page, so that no timer of it fires once the file's DOM is gone. A test that needs time to pass, such as rounds of a ping, drives it with fake timers rather than waiting for it.

## Concurrency

`pnpm test`, and so `pnpm check` and the push hook, tests a quarter of the cores' worth of packages at once (`--concurrency=25%`), and each package's Vitest runs on half the cores (`isolatedVitest()`), so that a push shares a loaded machine instead of oversubscribing it. A run that knows its machine, such as the CI's, sets the workers with `VERDIKT_TEST_MAX_WORKERS` (a number or a share such as `100%`), and calls `turbo run test` with a concurrency of its own.
