---
status: accepted
---

# 0116 — The CI waits for the public repository, and splits Docker from macOS

The workflows of ADR-0115 are written before the repository is public, when a macOS minute costs ten of a private plan's free minutes, and the standard macOS runners have no Docker, which the integration tests and the end-to-end specs against a real server need.

**Every workflow runs once the repository is public.** Each job carries `if: !github.event.repository.private`, so a push to the private repository creates a run whose jobs are skipped and bill nothing, and making the repository public turns the whole CI on without editing a file. The CI can still be started by hand while private (`workflow_dispatch`), to try it on purpose. The scheduled triage job has no repository in its event, so it asks the API whether the repository is private before it does anything.

**The tests that need Docker run on Linux, the app's tests on macOS.** `pnpm test:integration`, `pnpm test:compose` and the timing of the built server's boot run on an ubuntu runner, which has Docker. The lint, the typecheck, the unit tests, the end-to-end core and the other time budgets run on macOS, the platform the app ships on. The end-to-end specs against a real server start no container there: the runner starts Postgres from Homebrew and sets `VERDIKT_E2E_POSTGRES_URL`, and `apps/desktop/e2e/real-server.ts` creates each spec's database on that server instead of in a Testcontainers Postgres. On a machine with Docker the variable stays unset and nothing changes.

**Figures are recorded, never a verdict.** The performance job never fails the run: the time budgets of `pnpm perf` give a verdict per suite, and the gzip size of the web app's initial bundle is measured with size-limit. On `main`, the figures go into a history on the `gh-pages` branch through github-action-benchmark, without alerts that fail. On a pull request, a report compares them with the last figures of `main`, and a separate workflow, started by the end of the CI run, posts it as one comment that each push updates: a pull request from a fork has a read-only token, and the workflow that holds a write token runs none of the pull request's code.

**The personal list comes from a secret.** In the CI, `pnpm lint:personal-info` skips the runner's own identity, whose user name `runner` the repository uses as a word, and checks the list in the `VERDIKT_PERSONAL_INFO` secret. A pull request from a fork gets no secret, so its run checks nothing personal; the run on `main` after the merge does.

Rejected: workflows started by hand only, which step 15 would have to edit one by one; a repository variable as the switch, which leaves the CI off once public if it is forgotten; Docker in a virtual machine on the macOS runner, which the arm64 runners cannot nest; the end-to-end suite on Linux, where the app has no shortcuts yet; and a write token in the CI job itself, which a pull request could use.
